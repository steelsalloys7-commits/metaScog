import { useEffect, useState } from 'react';
import type { ToolRegistryItem } from '../types.ts';

interface EmbedResult {
  dimension: number;
  model_generation: number;
  vector: number[];
  pairwise_similarity: number | null;
  tool_matches: Array<{
    name: string;
    description: string;
    cosine_similarity: number;
  }>;
}

export function EmbedderPanel() {
  const [tools, setTools] = useState<ToolRegistryItem[]>([]);
  const [text, setText] = useState('navigate amnesic maze locked door');
  const [compareText, setCompareText] = useState('mental blank protective blockade');
  const [result, setResult] = useState<EmbedResult | null>(null);
  const [expandedTool, setExpandedTool] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/tools')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { tools?: ToolRegistryItem[] } | null) => {
        if (data?.tools) setTools(data.tools);
      })
      .catch(() => {
        // Non-fatal
      });
  }, []);

  const handleCompute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/embed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          compare_text: compareText.trim(),
          model_generation: 3,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Embedding computation failed.');
      }
      setResult((await res.json()) as EmbedResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Embedding request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#F3F4F6] tracking-tight">
          Embedder & Tool Registry
        </h1>
        <p className="text-sm text-[#9CA3AF] mt-1">
          Compute normalized 3,072-dimensional FNV-1a vectors, measure pairwise cosine similarity, and inspect registered grammar schemas.
        </p>
      </div>

      <form
        onSubmit={handleCompute}
        className="bg-[#111827] border border-[#1F2937] rounded-lg p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs text-[#9CA3AF]">Primary text</span>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs text-[#9CA3AF]">Compare text (optional)</span>
            <input
              type="text"
              value={compareText}
              onChange={(e) => setCompareText(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-[#1F2937] focus:border-[#2563EB] focus:outline-none rounded-md text-[#F3F4F6]"
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-4">
          {result ? (
            <div className="text-xs font-mono tabular-nums text-[#9CA3AF]">
              Dim {result.dimension}
              {result.pairwise_similarity !== null && (
                <>
                  <span className="mx-2 text-[#4B5563]">·</span>
                  Pairwise cosine:{' '}
                  <span className="text-[#F3F4F6] font-semibold">
                    {result.pairwise_similarity.toFixed(6)}
                  </span>
                </>
              )}
            </div>
          ) : (
            <span className="text-xs text-[#6B7280]">Vectors are normalized to unit L2 length.</span>
          )}
          <button
            type="submit"
            disabled={loading || !text.trim()}
            className="px-4 py-2 text-sm font-medium bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {loading ? 'Computing...' : 'Compute Similarity'}
          </button>
        </div>

        {error && <p className="text-xs text-[#DC2626]">{error}</p>}
      </form>

      {result && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-base font-semibold text-[#F3F4F6]">Ranked Tool Similarity</h2>
            <span className="text-xs font-mono tabular-nums text-[#9CA3AF]">
              First 6 dims: [{result.vector.slice(0, 6).map((v) => v.toFixed(4)).join(', ')}]
            </span>
          </div>

          <div className="overflow-x-auto border-t border-[#1F2937]">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[#9CA3AF] border-b border-[#1F2937]">
                  <th className="py-2.5 pr-3 font-medium">Tool</th>
                  <th className="py-2.5 px-3 font-medium">Description</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Cosine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937]">
                {result.tool_matches.map((m) => (
                  <tr key={m.name}>
                    <td className="py-2.5 pr-3 font-mono text-xs text-[#F3F4F6] whitespace-nowrap">
                      {m.name}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[#9CA3AF]">{m.description}</td>
                    <td className="py-2.5 pl-3 font-mono tabular-nums text-xs text-[#F3F4F6] text-right">
                      {m.cosine_similarity.toFixed(6)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#F3F4F6]">
          Registered Grammar Tools ({tools.length})
        </h2>
        <div className="divide-y divide-[#1F2937] border-t border-[#1F2937]">
          {tools.map((tool) => {
            const open = expandedTool === tool.name;
            return (
              <div key={tool.name} className="py-3 space-y-2">
                <button
                  type="button"
                  onClick={() => setExpandedTool(open ? null : tool.name)}
                  className="w-full text-left flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-mono text-sm text-[#F3F4F6]">{tool.name}</div>
                    <div className="text-xs text-[#9CA3AF] mt-0.5">{tool.description}</div>
                  </div>
                  <span className="text-xs text-[#60A5FA] whitespace-nowrap shrink-0">
                    {open ? 'Hide schema' : 'View schema'}
                  </span>
                </button>
                {open && (
                  <pre className="p-3 bg-[#111827] border border-[#1F2937] rounded-md text-xs font-mono text-[#D1D5DB] overflow-auto">
                    {JSON.stringify(tool.parameters_json_schema, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
