import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search, X } from 'lucide-react';
import {
  GUIDE_SHEETS,
  type GuideSheetId,
  buildCompleteHandbookPdfInput,
  buildGuideCommands,
  buildGuideHints,
  buildPdfInputForSheet,
} from '../lib/guideCatalog.ts';
import { buildGuidePdfBytes, downloadPdfBytes } from '../lib/pdfGenerator.ts';

type SheetFilter = 'all' | GuideSheetId;
type OriginMode = 'local' | 'current';

export function GuidesPanel() {
  const [sheetFilter, setSheetFilter] = useState<SheetFilter>('all');
  const [originMode, setOriginMode] = useState<OriginMode>('local');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lastDownload, setLastDownload] = useState<{ filename: string; pageCount: number } | null>(null);

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:3000';
  const activeBaseUrl = originMode === 'local' ? 'http://127.0.0.1:3000' : currentOrigin;

  const allHints = useMemo(() => buildGuideHints(), []);
  const allCommands = useMemo(() => buildGuideCommands(activeBaseUrl), [activeBaseUrl]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredHints = useMemo(() => {
    return allHints.filter((h) => {
      if (sheetFilter !== 'all' && h.sheet !== sheetFilter) return false;
      if (!normalizedQuery) return true;
      return h.text.toLowerCase().includes(normalizedQuery);
    });
  }, [allHints, sheetFilter, normalizedQuery]);

  const filteredCommands = useMemo(() => {
    return allCommands.filter((c) => {
      if (sheetFilter !== 'all' && c.sheet !== sheetFilter) return false;
      if (!normalizedQuery) return true;
      return (
        c.label.toLowerCase().includes(normalizedQuery) ||
        c.command.toLowerCase().includes(normalizedQuery) ||
        c.note.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [allCommands, sheetFilter, normalizedQuery]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  const handleDownloadSheet = (sheetId: GuideSheetId) => {
    const meta = GUIDE_SHEETS.find((s) => s.id === sheetId);
    if (!meta) return;
    const { bytes, pageCount } = buildGuidePdfBytes(
      buildPdfInputForSheet(sheetId, activeBaseUrl),
    );
    downloadPdfBytes(meta.filename, bytes);
    setLastDownload({ filename: meta.filename, pageCount });
  };

  const handleDownloadHandbook = () => {
    const filename = 'metaeye-void-handbook.pdf';
    const { bytes, pageCount } = buildGuidePdfBytes(
      buildCompleteHandbookPdfInput(activeBaseUrl),
    );
    downloadPdfBytes(filename, bytes);
    setLastDownload({ filename, pageCount });
  };

  const sheetLabelById = (id: GuideSheetId) =>
    GUIDE_SHEETS.find((s) => s.id === id)?.shortLabel ?? id;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[#F3F4F6] tracking-tight">
            Hints &amp; PDF Command Guides
          </h1>
          <p className="text-sm text-[#9CA3AF]">
            Offline reference sheets and copyable terminal commands generated directly in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="inline-flex items-center p-1 bg-[#111827] border border-[#1F2937] rounded-md"
            role="group"
            aria-label="Target command base URL"
          >
            <button
              type="button"
              onClick={() => setOriginMode('local')}
              className={`px-3 py-1.5 text-xs font-mono rounded transition-colors whitespace-nowrap shrink-0 ${
                originMode === 'local'
                  ? 'bg-[#1F2937] text-[#F3F4F6]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              127.0.0.1:3000
            </button>
            <button
              type="button"
              onClick={() => setOriginMode('current')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                originMode === 'current'
                  ? 'bg-[#1F2937] text-[#F3F4F6]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              Current Origin
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadHandbook}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download Handbook
          </button>
        </div>
      </div>

      {lastDownload && (
        <div className="flex items-center gap-2 text-xs text-[#16A34A] py-2 border-y border-[#1F2937]">
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>
            Downloaded <span className="font-mono">{lastDownload.filename}</span> ({lastDownload.pageCount}{' '}
            {lastDownload.pageCount === 1 ? 'page' : 'pages'}, A4 PDF)
          </span>
        </div>
      )}

      {/* Four PDF Guide Sheet Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GUIDE_SHEETS.map((sheet) => {
          const cmdCount = allCommands.filter((c) => c.sheet === sheet.id).length;
          const hintCount = allHints.filter((h) => h.sheet === sheet.id).length;
          return (
            <div
              key={sheet.id}
              className="bg-[#111827] border border-[#1F2937] rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="text-base font-semibold text-[#F3F4F6]">{sheet.title}</div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">{sheet.description}</p>
                <div className="text-xs text-[#6B7280] font-mono tabular-nums pt-1">
                  {cmdCount} commands
                  <span className="mx-2" aria-hidden="true">·</span>
                  {hintCount} hints
                  <span className="mx-2" aria-hidden="true">·</span>
                  A4 PDF
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#1F2937]">
                <span className="text-[11px] font-mono text-[#9CA3AF] truncate">
                  {sheet.filename}
                </span>
                <button
                  type="button"
                  onClick={() => handleDownloadSheet(sheet.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] hover:text-white rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Filter tabs + search */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111827] border border-[#1F2937] rounded-md">
            <button
              type="button"
              onClick={() => setSheetFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                sheetFilter === 'all'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              All
            </button>
            {GUIDE_SHEETS.map((sheet) => (
              <button
                key={sheet.id}
                type="button"
                onClick={() => setSheetFilter(sheet.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  sheetFilter === sheet.id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {sheet.shortLabel}
              </button>
            ))}
          </div>

          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search commands, flags, endpoints..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-[#111827] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6] placeholder-[#6B7280]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 text-[#6B7280] hover:text-[#F3F4F6] absolute right-2 top-1/2 -translate-y-1/2"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Built-in Hints */}
        {filteredHints.length > 0 && (
          <div className="space-y-2 pt-2">
            <h2 className="text-base font-semibold text-[#F3F4F6]">Built-in Hints</h2>
            <div className="divide-y divide-[#1F2937] border-y border-[#1F2937]">
              {filteredHints.map((hint) => (
                <div key={hint.id} className="py-3 flex flex-wrap items-baseline justify-between gap-3">
                  <p className="text-xs text-[#D1D5DB] leading-relaxed flex-1 min-w-[240px]">
                    {hint.text}
                  </p>
                  <span className="text-[11px] font-mono text-[#6B7280] whitespace-nowrap shrink-0">
                    {sheetLabelById(hint.sheet)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Command List Table */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#F3F4F6]">Command List</h2>
            <span className="text-xs font-mono tabular-nums text-[#9CA3AF]">
              {filteredCommands.length} shown
            </span>
          </div>

          {filteredCommands.length === 0 && filteredHints.length === 0 ? (
            <div className="py-10 text-center bg-[#111827] border border-[#1F2937] rounded-lg space-y-3">
              <p className="text-sm text-[#9CA3AF]">
                No hints or commands match &ldquo;{searchQuery}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSheetFilter('all');
                }}
                className="px-3 py-1.5 text-xs font-medium text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded-md transition-colors"
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#1F2937] rounded-lg bg-[#111827]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[#9CA3AF] border-b border-[#1F2937]">
                    <th className="py-2.5 px-3 font-medium">Command &amp; Note</th>
                    <th className="py-2.5 px-3 font-medium">Sheet</th>
                    <th className="py-2.5 px-3 font-medium text-right">Copy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2937]">
                  {filteredCommands.map((item) => (
                    <tr key={item.id} className="align-top hover:bg-[#0B1120]/40">
                      <td className="py-3 px-3 space-y-1.5 min-w-[280px]">
                        <div className="text-xs font-medium text-[#F3F4F6]">{item.label}</div>
                        <pre className="font-mono text-[11px] text-[#60A5FA] whitespace-pre-wrap break-all leading-relaxed">
                          {item.command}
                        </pre>
                        <div className="text-[11px] text-[#9CA3AF] leading-relaxed">
                          {item.note}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#9CA3AF] font-mono whitespace-nowrap">
                        {sheetLabelById(item.sheet)}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.command)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[#D1D5DB] border border-[#1F2937] hover:border-[#374151] rounded-md transition-colors whitespace-nowrap shrink-0"
                          aria-label={`Copy ${item.label}`}
                        >
                          {copiedKey === item.id ? (
                            <>
                              <Check className="w-3 h-3 text-[#16A34A]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
