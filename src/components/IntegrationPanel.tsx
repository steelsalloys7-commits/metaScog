import { useEffect, useState } from 'react';
import { Check, Copy, Download, RefreshCw } from 'lucide-react';

interface CoreConceptLayer {
  id: string;
  title: string;
  role: string;
  source_anchor: string;
  endpoints: string[];
}

interface IntegrationEndpoint {
  method: 'GET' | 'POST';
  path: string;
  layer: string;
  gate: 'open' | 'sovereign_confirm' | 'token_scoped' | 'webhook_guarded';
  summary: string;
}

interface IntegrationManifest {
  repo: string;
  version: string;
  entry_doc: string;
  qssu_state: string;
  offline_first: boolean;
  runtime: {
    active_generation: number;
    active_generation_label: string;
    active_layers: number;
    discord_mode: 'live' | 'dry-run';
    termux_entry: string;
  };
  contracts: string[];
  core_concepts: CoreConceptLayer[];
  endpoints: IntegrationEndpoint[];
}

interface LexForensicaAxiom {
  id: string;
  title: string;
  rule: string;
  enforcement: string;
  maps_to_layer: string;
}

interface LexForensicaPayload {
  id: string;
  format: string;
  axioms: LexForensicaAxiom[];
  files: {
    yaml: { filename: string; content: string };
    modelfile: { filename: string; content: string };
  };
  commands: {
    ollama_create: string;
    ollama_run: string;
  };
}

const GATE_LABELS: Record<IntegrationEndpoint['gate'], string> = {
  open: 'Open',
  sovereign_confirm: 'Sovereign Gate',
  token_scoped: 'Token Scoped',
  webhook_guarded: 'Webhook Guard',
};

export function IntegrationPanel() {
  const [manifest, setManifest] = useState<IntegrationManifest | null>(null);
  const [lexData, setLexData] = useState<LexForensicaPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [layerFilter, setLayerFilter] = useState<string>('ALL');
  const [activeFile, setActiveFile] = useState<'yaml' | 'modelfile'>('yaml');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [manifestRes, lexRes] = await Promise.all([
        fetch('/api/integration/manifest'),
        fetch('/api/integration/lex-forensica?format=json'),
      ]);
      if (!manifestRes.ok || !lexRes.ok) {
        throw new Error('Could not load integration manifest or Lex Forensica assets.');
      }
      setManifest((await manifestRes.json()) as IntegrationManifest);
      setLexData((await lexRes.json()) as LexForensicaPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load integration data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.split('/').pop() ?? filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 bg-[#111827] rounded-md animate-pulse" />
        <div className="h-40 bg-[#111827] rounded-lg animate-pulse" />
        <div className="h-64 bg-[#111827] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error || !manifest || !lexData) {
    return (
      <div className="p-6 bg-[#111827] border border-[#DC2626]/60 rounded-lg space-y-3">
        <p className="text-sm text-[#FCA5A5]">{error ?? 'Integration data unavailable.'}</p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="px-3 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md"
        >
          Retry
        </button>
      </div>
    );
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:3000';
  const filteredEndpoints =
    layerFilter === 'ALL'
      ? manifest.endpoints
      : manifest.endpoints.filter((ep) => ep.layer === layerFilter);
  const selectedAsset = activeFile === 'yaml' ? lexData.files.yaml : lexData.files.modelfile;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F3F4F6] tracking-tight">
            Integration Entry &amp; Lex Forensica
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Canonical combo-repo alignment manifest, live endpoints ({manifest.endpoints.length}), and local AI format files for the {lexData.axioms.length} Lex Forensica axioms.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void copyText('manifest-url', `${origin}/api/integration/manifest`)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded-md transition-colors whitespace-nowrap"
          >
            {copiedKey === 'manifest-url' ? (
              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            Copy Manifest URL
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded-md transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Core Concept Alignment */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#F3F4F6]">
            Core Concept Alignment Layers
          </h2>
          <span className="text-xs font-mono text-[#9CA3AF]">
            {manifest.entry_doc} · {manifest.qssu_state}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {manifest.core_concepts.map((layer) => (
            <div
              key={layer.id}
              className="bg-[#111827] border border-[#1F2937] rounded-lg p-4 space-y-2"
            >
              <div className="text-xs font-mono text-[#60A5FA]">{layer.id}</div>
              <div className="text-sm font-semibold text-[#F3F4F6]">{layer.title}</div>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">{layer.role}</p>
              <div className="pt-2 border-t border-[#1F2937] text-[11px] font-mono text-[#6B7280] truncate">
                {layer.source_anchor}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Aligned Endpoint Index */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#F3F4F6]">
            Aligned Repo Endpoints
          </h2>
          <select
            value={layerFilter}
            onChange={(e) => setLayerFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-[#111827] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
          >
            <option value="ALL">All layers ({manifest.endpoints.length})</option>
            {manifest.core_concepts.map((layer) => (
              <option key={layer.id} value={layer.id}>
                {layer.id}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto border border-[#1F2937] rounded-lg bg-[#111827]">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#9CA3AF] border-b border-[#1F2937]">
                <th className="py-2.5 px-3 font-medium">Method</th>
                <th className="py-2.5 px-3 font-medium">Endpoint</th>
                <th className="py-2.5 px-3 font-medium">Layer</th>
                <th className="py-2.5 px-3 font-medium">Gate</th>
                <th className="py-2.5 px-3 font-medium">Summary</th>
                <th className="py-2.5 px-3 font-medium text-right">Copy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {filteredEndpoints.map((ep) => {
                const epKey = `${ep.method}-${ep.path}`;
                const sampleCurl = `curl -s ${ep.method === 'POST' ? '-X POST -H "Content-Type: application/json" -d \'{}\' ' : ''}${origin}${ep.path}`;
                return (
                  <tr key={epKey} className="hover:bg-[#0B1120]/50">
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#60A5FA] whitespace-nowrap">
                      {ep.method}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#F3F4F6] whitespace-nowrap">
                      {ep.path}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#9CA3AF] whitespace-nowrap">
                      {ep.layer.split('_')[0]}
                    </td>
                    <td className="py-2.5 px-3 text-[#D1D5DB] whitespace-nowrap">
                      {GATE_LABELS[ep.gate]}
                    </td>
                    <td className="py-2.5 px-3 text-[#9CA3AF] min-w-[220px]">
                      {ep.summary}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => void copyText(epKey, sampleCurl)}
                        className="p-1 text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors"
                        title="Copy curl snippet"
                        aria-label={`Copy curl for ${ep.path}`}
                      >
                        {copiedKey === epKey ? (
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Lex Forensica Axioms & Local AI Format Viewer */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#F3F4F6]">
              Lex Forensica Axioms (Local AI Blueprint)
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-1">
              Build an offline-first local AI honoring chain-of-custody, non-fabrication, falsification, and Sovereign &apos;I&apos; gating.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyText('ollama-cmd', lexData.commands.ollama_create)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono text-[#D1D5DB] bg-[#111827] border border-[#1F2937] hover:border-[#374151] rounded-md whitespace-nowrap"
          >
            {copiedKey === 'ollama-cmd' ? (
              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            Copy ollama create
          </button>
        </div>

        <div className="overflow-x-auto border border-[#1F2937] rounded-lg bg-[#111827]">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#9CA3AF] border-b border-[#1F2937]">
                <th className="py-2.5 px-3 font-medium">ID</th>
                <th className="py-2.5 px-3 font-medium">Axiom</th>
                <th className="py-2.5 px-3 font-medium">Rule</th>
                <th className="py-2.5 px-3 font-medium">Enforcement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2937]">
              {lexData.axioms.map((ax) => (
                <tr key={ax.id}>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#60A5FA] whitespace-nowrap">
                    {ax.id}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-[#F3F4F6] whitespace-nowrap">
                    {ax.title}
                  </td>
                  <td className="py-2.5 px-3 text-[#9CA3AF] min-w-[260px]">{ax.rule}</td>
                  <td className="py-2.5 px-3 font-mono text-[#D1D5DB] whitespace-nowrap">
                    {ax.enforcement}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* File switcher & viewer */}
        <div className="bg-[#111827] border border-[#1F2937] rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#1F2937]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveFile('yaml')}
                className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors ${
                  activeFile === 'yaml'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6] bg-[#0B1120] border border-[#1F2937]'
                }`}
              >
                lex_forensica.llm.yaml
              </button>
              <button
                type="button"
                onClick={() => setActiveFile('modelfile')}
                className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors ${
                  activeFile === 'modelfile'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6] bg-[#0B1120] border border-[#1F2937]'
                }`}
              >
                Modelfile.lex-forensica
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void copyText('active-asset', selectedAsset.content)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded-md whitespace-nowrap"
              >
                {copiedKey === 'active-asset' ? (
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Copy File
              </button>
              <button
                type="button"
                onClick={() => downloadFile(selectedAsset.filename, selectedAsset.content)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
          </div>

          <pre className="p-4 text-[11px] leading-relaxed font-mono text-[#D1D5DB] bg-[#0B1120] overflow-x-auto max-h-[420px] overflow-y-auto">
            {selectedAsset.content}
          </pre>
        </div>
      </section>
    </div>
  );
}
