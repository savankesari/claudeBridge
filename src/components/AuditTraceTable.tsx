import React, { useState } from 'react';
import { Search, Trash2, RefreshCw } from 'lucide-react';
import { ClaudeModelId } from '../mcp/protocol';

export interface RpcTraceRow {
  id: string;
  timestamp: string;
  callerAgent: string;
  method: string;
  toolName?: string;
  model?: ClaudeModelId;
  latencyMs: number;
  status: 'ok' | 'error';
  improvementDelta?: number;
  requestPreview: string;
  responsePreview: string;
}

interface AuditTraceTableProps {
  traces: RpcTraceRow[];
  isLoading: boolean;
  onRefresh: () => void;
  onClear: () => void;
}

export const AuditTraceTable: React.FC<AuditTraceTableProps> = ({
  traces,
  isLoading,
  onRefresh,
  onClear,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ok' | 'error'>('all');
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(traces[0]?.id || null);

  const filteredTraces = traces.filter((row) => {
    if (statusFilter !== 'all' && row.status !== statusFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      row.method.toLowerCase().includes(q) ||
      (row.toolName && row.toolName.toLowerCase().includes(q)) ||
      (row.model && row.model.toLowerCase().includes(q)) ||
      row.callerAgent.toLowerCase().includes(q) ||
      row.id.toLowerCase().includes(q)
    );
  });

  const selectedTrace = filteredTraces.find((t) => t.id === selectedTraceId) || filteredTraces[0] || null;

  return (
    <section aria-label="MCP JSON-RPC Audit and Security Trace Log" className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              MCP JSON-RPC 2.0 Audit & Security Trace Log
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Every AI-to-AI tool call and protocol handshake is logged with automatic credential redaction and latency metrics.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Filter RPC traces"
                placeholder="Search tool, model, agent..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['all', 'ok', 'error'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status === 'all' ? 'All' : status === 'ok' ? 'Nominal' : 'Errors'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={onClear}
              className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Trace Log
            </button>
          </div>
        </div>

        {/* High-Density Data Table */}
        <div className="mt-4 overflow-x-auto border border-slate-200 rounded-md">
          {filteredTraces.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="text-sm font-semibold text-slate-800">
                No matching JSON-RPC trace entries
              </div>
              <p className="text-xs text-slate-500">
                Run a tool in the Self-Improvement Arena or dispatch a frame in the JSON-RPC Inspector to populate the trace log.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                  <th className="py-2.5 px-3">Trace ID</th>
                  <th className="py-2.5 px-3">Caller Agent</th>
                  <th className="py-2.5 px-3">RPC Method / Tool</th>
                  <th className="py-2.5 px-3">Claude Model</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Rubric Gain</th>
                  <th className="py-2.5 px-3 text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredTraces.map((row) => {
                  const isSelected = selectedTrace?.id === row.id;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedTraceId(row.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 font-medium">
                        {row.id}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{row.callerAgent}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-900">
                        {row.method}
                        {row.toolName ? ` · ${row.toolName}` : ''}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">
                        {row.model || '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`font-medium ${
                            row.status === 'ok' ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {row.status === 'ok' ? 'Nominal (200)' : 'Fault (4xx)'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                        {row.improvementDelta !== undefined ? `+${row.improvementDelta} pts` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {row.latencyMs} ms
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Selected Trace Frame Details */}
        {selectedTrace && (
          <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Scrubbed Request Envelope ({selectedTrace.id})
                </span>
                <span className="font-mono tabular-nums">
                  {new Date(selectedTrace.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <pre className="p-2.5 bg-slate-900 text-slate-100 rounded text-xs font-mono overflow-x-auto">
                <code>{selectedTrace.requestPreview}</code>
              </pre>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Scrubbed Response Summary
                </span>
                <span className="font-mono tabular-nums">{selectedTrace.latencyMs} ms</span>
              </div>
              <pre className="p-2.5 bg-slate-900 text-slate-100 rounded text-xs font-mono overflow-x-auto">
                <code>{selectedTrace.responsePreview}</code>
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
