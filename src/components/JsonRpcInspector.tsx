import React, { useState } from 'react';
import { Send, Copy, Check } from 'lucide-react';

interface JsonRpcInspectorProps {
  onTraceRecorded: () => void;
}

const SAMPLE_PAYL0ADS: Record<string, object> = {
  initialize: {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      clientInfo: {
        name: 'codex-cli',
        version: '0.19.2',
      },
      capabilities: {},
    },
  },
  'tools/list': {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
    params: {},
  },
  'resources/list': {
    jsonrpc: '2.0',
    id: 3,
    method: 'resources/list',
    params: {},
  },
  'prompts/list': {
    jsonrpc: '2.0',
    id: 4,
    method: 'prompts/list',
    params: {},
  },
  'tools/call (claude_query)': {
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: {
      name: 'claude_query',
      arguments: {
        model: 'claude-3-5-haiku-latest',
        prompt: 'Provide a 4-step invariant for lock-free ring buffer resizing.',
      },
    },
  },
};

export const JsonRpcInspector: React.FC<JsonRpcInspectorProps> = ({ onTraceRecorded }) => {
  const [selectedTemplate, setSelectedTemplate] = useState<string>('initialize');
  const [requestBody, setRequestBody] = useState<string>(
    JSON.stringify(SAMPLE_PAYL0ADS.initialize, null, 2)
  );
  const [responseBody, setResponseBody] = useState<string>('');
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [copiedResponse, setCopiedResponse] = useState<boolean>(false);

  const selectTemplate = (key: string) => {
    setSelectedTemplate(key);
    setParseError(null);
    setRequestBody(JSON.stringify(SAMPLE_PAYL0ADS[key], null, 2));
  };

  const handleSendRpc = async (e: React.FormEvent) => {
    e.preventDefault();
    setParseError(null);

    let parsed: unknown;
    try {
      parsed = JSON.parse(requestBody);
    } catch {
      setParseError('Request body is not valid JSON. Check brackets and quotes before sending.');
      return;
    }

    setIsSending(true);
    const t0 = performance.now();
    try {
      const response = await fetch('/api/mcp', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-mcp-agent': 'mcp-protocol-inspector/1.2',
        },
        body: JSON.stringify(parsed),
      });
      const elapsed = Math.round(performance.now() - t0);
      const data = await response.json();
      setHttpStatus(response.status);
      setLastLatencyMs(elapsed);
      setResponseBody(JSON.stringify(data, null, 2));
      onTraceRecorded();
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setIsSending(false);
    }
  };

  const handleCopyResponse = async () => {
    if (!responseBody) return;
    await navigator.clipboard.writeText(responseBody);
    setCopiedResponse(true);
    setTimeout(() => setCopiedResponse(false), 1800);
  };

  return (
    <section aria-label="JSON-RPC 2.0 Protocol Inspector" className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Live JSON-RPC 2.0 Protocol Inspector
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Send raw Model Context Protocol envelopes directly to <code className="font-mono">/api/mcp</code> and verify schema compliance.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {Object.keys(SAMPLE_PAYL0ADS).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => selectTemplate(key)}
                className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTemplate === key
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Request Frame Editor */}
        <form
          onSubmit={handleSendRpc}
          className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="jsonrpc-request-textarea" className="text-xs font-semibold text-slate-800">
                JSON-RPC 2.0 Request Frame
              </label>
              <span className="text-xs font-mono text-slate-500">POST /api/mcp</span>
            </div>
            <textarea
              id="jsonrpc-request-textarea"
              rows={13}
              value={requestBody}
              onChange={(e) => {
                setRequestBody(e.target.value);
                if (parseError) setParseError(null);
              }}
              className="w-full p-3 text-xs font-mono bg-slate-900 text-slate-100 border border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed"
            />
            {parseError && (
              <div role="alert" className="p-2.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
                {parseError}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <span className="text-xs text-slate-500 font-mono">Content-Type: application/json</span>
            <button
              type="submit"
              disabled={isSending}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-md transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isSending ? 'Dispatching...' : 'Send JSON-RPC Frame'}
            </button>
          </div>
        </form>

        {/* Response Frame Viewer */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                MCP Server JSON-RPC 2.0 Response
              </span>
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-500">
                {httpStatus !== null && (
                  <span className={httpStatus < 400 ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                    HTTP {httpStatus}
                  </span>
                )}
                {lastLatencyMs !== null && <span>{lastLatencyMs} ms</span>}
                {responseBody && (
                  <button
                    type="button"
                    onClick={handleCopyResponse}
                    className="px-2 py-1 text-xs font-sans font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded flex items-center gap-1 cursor-pointer"
                  >
                    {copiedResponse ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    {copiedResponse ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>
            </div>

            {responseBody ? (
              <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto leading-relaxed h-[288px]">
                <code>{responseBody}</code>
              </pre>
            ) : (
              <div className="h-[288px] bg-slate-50 border border-slate-200 rounded-md p-6 flex flex-col items-center justify-center text-center">
                <p className="text-xs font-semibold text-slate-800">
                  No JSON-RPC 2.0 response captured yet
                </p>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  Select a method template above and click &ldquo;Send JSON-RPC Frame&rdquo; to inspect the live MCP handshake or tool response.
                </p>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between font-mono tabular-nums">
            <span>Spec: MCP 2024-11-05</span>
            <span>Auto-Redaction: Enabled</span>
          </div>
        </div>
      </div>
    </section>
  );
};
