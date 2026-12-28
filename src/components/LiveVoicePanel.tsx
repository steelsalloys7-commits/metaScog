import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, Square } from 'lucide-react';
import type { MetacogSessionDoc } from '../types.ts';

interface Props {
  activeSession: MetacogSessionDoc | null;
  onVoiceTurnComplete: (payload: {
    repairedTranscript: string;
    channel1Vocal: string;
    confidence: number;
  }) => Promise<void>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

export function LiveVoicePanel({ activeSession, onVoiceTurnComplete }: Props) {
  const [micActive, setMicActive] = useState(false);
  const [vadState, setVadState] = useState<string>('Listening');
  const [silenceMs, setSilenceMs] = useState(0);
  const [repetitions, setRepetitions] = useState(0);
  const [bargeIn, setBargeIn] = useState(false);
  const [rmsLevel, setRmsLevel] = useState(0);
  const [hesitation, setHesitation] = useState(false);
  const [speakBack, setSpeakBack] = useState(true);
  const [language, setLanguage] = useState<'EN' | 'CZ'>(
    activeSession?.activeLanguage ?? 'EN',
  );
  const [transcript, setTranscript] = useState(
    'The coax system hit a glass pain lock in the actor buffer',
  );
  const [repairedTranscript, setRepairedTranscript] = useState<string | null>(null);
  const [channel1Reply, setChannel1Reply] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [dispatching, setDispatching] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const intervalRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const historyRef = useRef<number[]>(new Array(32).fill(0));
  const [bars, setBars] = useState<number[]>(new Array(32).fill(0));

  const stopMicrophone = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped recognition
    }
    recognitionRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setMicActive(false);
    setRmsLevel(0);
  };

  useEffect(() => {
    return () => {
      stopMicrophone();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const dispatchUtterance = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    setDispatching(true);
    setMicError(null);
    try {
      const res = await fetch('/api/voice/utterance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: activeSession?.id ?? 'default-voice-session',
          transcript: clean,
          language,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `Voice dispatch failed (HTTP ${res.status})`);
      }
      const data = (await res.json()) as {
        transcript_repaired: string;
        channel_1_vocal: string;
        confidence: number;
      };
      setRepairedTranscript(data.transcript_repaired);
      setChannel1Reply(data.channel_1_vocal);
      setVadState('SpeakingChannel1');
      await onVoiceTurnComplete({
        repairedTranscript: data.transcript_repaired,
        channel1Vocal: data.channel_1_vocal,
        confidence: data.confidence,
      });

      if (speakBack && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(data.channel_1_vocal);
        utter.lang = language === 'CZ' ? 'cs-CZ' : 'en-US';
        utter.onend = () => setVadState('Listening');
        window.speechSynthesis.speak(utter);
      }
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Voice dispatch failed.');
    } finally {
      setDispatching(false);
    }
  };

  const startMicrophone = async () => {
    setMicError(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMicError(
        'Browser microphone capture requires a secure origin. On Termux/Android, open http://127.0.0.1:3000 or http://localhost:3000 directly on the device (or use the transcript box below).',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const timeDomain = new Float32Array(analyser.fftSize);
      setMicActive(true);

      // Optional browser SpeechRecognition for live transcript capture
      const speechWin = window as unknown as {
        SpeechRecognition?: SpeechCtor;
        webkitSpeechRecognition?: SpeechCtor;
      };
      const RecognitionCtor = speechWin.SpeechRecognition ?? speechWin.webkitSpeechRecognition;
      if (RecognitionCtor) {
        try {
          const rec = new RecognitionCtor();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = language === 'CZ' ? 'cs-CZ' : 'en-US';
          rec.onresult = (ev) => {
            const chunks: string[] = [];
            for (let i = 0; i < ev.results.length; i++) {
              const item = ev.results[i]?.[0]?.transcript;
              if (item) chunks.push(item);
            }
            if (chunks.length > 0) setTranscript(chunks.join(' '));
          };
          rec.onerror = () => {
            // Non-fatal: manual transcript remains available
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // SpeechRecognition unsupported in some embedded browsers
        }
      }

      intervalRef.current = window.setInterval(() => {
        analyser.getFloatTimeDomainData(timeDomain);
        const pcmInt16: number[] = [];
        let sumSq = 0;
        for (let i = 0; i < Math.min(256, timeDomain.length); i++) {
          const sample = Math.max(-1, Math.min(1, timeDomain[i]));
          const s16 = Math.round(sample * 32767);
          pcmInt16.push(s16);
          sumSq += s16 * s16;
        }
        const rms = Math.sqrt(sumSq / Math.max(1, pcmInt16.length));
        setRmsLevel(Math.round(rms));
        historyRef.current = [...historyRef.current.slice(1), Math.min(1, rms / 4000)];
        setBars(historyRef.current);

        void fetch('/api/voice/vad', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            session_id: activeSession?.id ?? 'default-voice-session',
            pcm_16khz_mono: pcmInt16,
            has_hesitation_marker: hesitation,
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (!data) return;
            setVadState(data.vad_state);
            setSilenceMs(data.accumulated_silence_ms);
            setRepetitions(data.detected_word_repetitions);
            setBargeIn(Boolean(data.barge_in_triggered));
          })
          .catch(() => {
            // Ignore transient frame poll errors
          });
      }, 200);
    } catch (err) {
      setMicError(
        err instanceof Error
          ? `Microphone access failed: ${err.message}`
          : 'Microphone access was denied.',
      );
      stopMicrophone();
    }
  };

  const handleBargeIn = () => {
    window.speechSynthesis?.cancel();
    setVadState('Listening');
    setBargeIn(true);
  };

  const vadColor =
    vadState === 'MetacogPauseHold'
      ? 'text-[#D97706]'
      : vadState === 'SpeakingChannel1'
        ? 'text-[#16A34A]'
        : vadState === 'DispatchingToNeedle'
          ? 'text-[#60A5FA]'
          : 'text-[#F3F4F6]';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F3F4F6] tracking-tight">
            LiveVoice Interlock
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Browser microphone RMS monitoring, precision-aware VAD pause holds, and Bayesian phonetic STT repair.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBargeIn}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded-md transition-colors whitespace-nowrap"
          >
            <Square className="w-3.5 h-3.5" />
            Stop Speech
          </button>
          <button
            type="button"
            onClick={() => (micActive ? stopMicrophone() : void startMicrophone())}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              micActive
                ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            {micActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {micActive ? 'Stop Microphone' : 'Start Microphone'}
          </button>
        </div>
      </div>

      {/* Real-time VAD Readout & Waveform */}
      <section className="bg-[#111827] border border-[#1F2937] rounded-lg p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-[#9CA3AF]">VAD state</div>
            <div className={`font-mono font-medium mt-1 ${vadColor}`}>
              {micActive ? '● ' : ''}
              {vadState}
            </div>
          </div>
          <div>
            <div className="text-[#9CA3AF]">RMS energy</div>
            <div className="font-mono tabular-nums text-[#F3F4F6] mt-1">{rmsLevel}</div>
          </div>
          <div>
            <div className="text-[#9CA3AF]">Silence accumulated</div>
            <div className="font-mono tabular-nums text-[#F3F4F6] mt-1">{silenceMs} ms</div>
          </div>
          <div>
            <div className="text-[#9CA3AF]">Hesitation count</div>
            <div className="font-mono tabular-nums text-[#F3F4F6] mt-1">
              {repetitions}
              {bargeIn ? ' · Barge-in' : ''}
            </div>
          </div>
        </div>

        {/* Live RMS bar meter */}
        <div
          className="h-20 flex items-end gap-1 pt-2 border-t border-[#1F2937]"
          aria-label="Live microphone RMS waveform"
        >
          {bars.map((val, idx) => (
            <div
              key={idx}
              className="flex-1 bg-[#2563EB]/80 rounded-t-sm transition-transform duration-100 origin-bottom"
              style={{ height: `${Math.max(4, Math.round(val * 100))}%` }}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-[#D1D5DB]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={hesitation}
              onChange={(e) => setHesitation(e.target.checked)}
              className="accent-[#2563EB]"
            />
            <span>Hesitation marker (extends end-of-turn to 2200 ms)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={speakBack}
              onChange={(e) => setSpeakBack(e.target.checked)}
              className="accent-[#2563EB]"
            />
            <Volume2 className="w-3.5 h-3.5 text-[#9CA3AF]" />
            <span>Speak Channel 1 reply</span>
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value === 'CZ' ? 'CZ' : 'EN')}
            className="px-2.5 py-1 bg-[#0B1120] border border-[#1F2937] rounded text-xs text-[#F3F4F6]"
          >
            <option value="EN">EN</option>
            <option value="CZ">CZ</option>
          </select>
        </div>

        {micError && <p className="text-xs text-[#DC2626]">{micError}</p>}
      </section>

      {/* STT Repair & Dispatch */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#F3F4F6]">
            Transcript & Phonetic Repair
          </h2>
          <span className="text-xs text-[#9CA3AF]">
            Auto-repairs terms like coax system → COEX system, glass pain lock → Glass-Pane Lock
          </span>
        </div>

        <div className="space-y-3">
          <textarea
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Speak with your microphone or type a raw transcript..."
            className="w-full px-3 py-2.5 text-sm bg-[#111827] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
          />
          <button
            type="button"
            disabled={dispatching || !transcript.trim()}
            onClick={() => void dispatchUtterance(transcript)}
            className="px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {dispatching ? 'Repairing & Dispatching...' : 'Repair & Dispatch Transcript'}
          </button>
        </div>

        {(repairedTranscript || channel1Reply) && (
          <dl className="divide-y divide-[#1F2937] border-t border-[#1F2937] text-sm">
            {repairedTranscript && (
              <div className="py-3 space-y-1">
                <dt className="text-xs text-[#9CA3AF]">Repaired transcript</dt>
                <dd className="font-mono text-xs text-[#16A34A]">{repairedTranscript}</dd>
              </div>
            )}
            {channel1Reply && (
              <div className="py-3 space-y-1">
                <dt className="text-xs text-[#9CA3AF]">Channel 1 vocal reply</dt>
                <dd className="text-sm text-[#E5E7EB] leading-relaxed">{channel1Reply}</dd>
              </div>
            )}
          </dl>
        )}
      </section>
    </div>
  );
}
