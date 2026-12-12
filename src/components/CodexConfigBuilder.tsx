import React, { useState } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import {
  CLAUDE_MODELS,
  ClaudeModelId,
  generateCodexConfigToml,
  generateStandaloneStdioServerCode,
  generateStandardMcpJson,
} from '../mcp/protocol';

interface CodexConfigBuilderProps {
  defaultExportTab?: 'codex-toml' | 'mcp-json' | 'stdio-script';
  repoSlug?: string;
  publicOrigin?: string;
}

export const CodexConfigBuilder: React.FC<CodexConfigBuilderProps> = ({
  defaultExportTab = 'codex-toml',
  repoSlug,
  publicOrigin,
}) => {
  const [serverName, setServerName] = useState<string>('claude_bridge');
  const [transport, setTransport] = useState<'stdio' | 'http'>('stdio');
  const [defaultModel, setDefaultModel] = useState<ClaudeModelId>('claude-sonnet-4-5');
  const [maxIterations, setMaxIterations] = useState<number>(2);
  const [enableRateLimitGuard, setEnableRateLimitGuard] = useState<boolean>(true);
  const [enableSecretRedaction, setEnableSecretRedaction] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'codex-toml' | 'mcp-json' | 'stdio-script'>(defaultExportTab);
  const [copied, setCopied] = useState<boolean>(false);

  const origin = publicOrigin || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  const endpointUrl = `${origin}/mcp`;

  const configOptions = {
    serverName,
    transport,
    endpointUrl,
    defaultModel,
    maxIterations,
    enableRateLimitGuard,
    enableSecretRedaction,
    repoSlug,
  };

  const codexToml = generateCodexConfigToml(configOptions);
  const mcpJson = generateStandardMcpJson(configOptions);
  const stdioScript = generateStandaloneStdioServerCode(configOptions);

  const displayedCode =
    activeTab === 'codex-toml' ? codexToml : activeTab === 'mcp-json' ? mcpJson : stdioScript;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(displayedCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const filename =
      activeTab === 'codex-toml'
        ? 'config.toml'
        : activeTab === 'mcp-json'
          ? '.mcp.json'
          : 'claude-bridge-mcp.ts';
    const blob = new Blob([displayedCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Codex CLI and MCP Client Setup" className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Configuration Parameters */}
        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-zinc-950 font-display">
              Codex CLI &amp; Universal MCP Client Generator
            </h2>
            <p className="text-xs text-zinc-600 mt-1">
              Configure how Codex CLI, Claude Code, or ChatGPT connects to your repository&apos;s MCP server. Each user enters their own Claude key directly via <code className="font-mono">--api-key</code> or <code className="font-mono">Authorization: Bearer</code>.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="mcp-server-name" className="block text-xs font-semibold text-zinc-800 mb-1.5">
                MCP Server Namespace
              </label>
              <input
                id="mcp-server-name"
                type="text"
                value={serverName}
                onChange={(e) => setServerName(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-[#F8F9FA] border border-zinc-300 rounded-md text-zinc-950 focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-800 mb-1.5">
                Transport Layer
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-zinc-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setTransport('stdio')}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    transport === 'stdio'
                      ? 'bg-white text-blue-700 shadow-xs border border-zinc-200/80'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Local Stdio Pipe (Fastest)
                </button>
                <button
                  type="button"
                  onClick={() => setTransport('http')}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    transport === 'http'
                      ? 'bg-white text-blue-700 shadow-xs border border-zinc-200/80'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Streamable HTTP (/mcp)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="config-default-model" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Default Claude Model
                </label>
                <select
                  id="config-default-model"
                  value={defaultModel}
                  onChange={(e) => setDefaultModel(e.target.value as ClaudeModelId)}
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-md text-slate-900"
                >
                  {CLAUDE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="config-max-iterations" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Default Self-Improve Passes
                </label>
                <select
                  id="config-max-iterations"
                  value={maxIterations}
                  onChange={(e) => setMaxIterations(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-md text-slate-900"
                >
                  <option value={1}>1 Pass</option>
                  <option value={2}>2 Passes (Recommended)</option>
                  <option value={3}>3 Passes</option>
                </select>
              </div>
            </div>

            <div className="pt-2 space-y-2.5 border-t border-slate-200">
              <label className="flex items-center justify-between text-xs text-slate-800 cursor-pointer">
                <span className="font-medium">Automatic Key & Token Redaction Filter</span>
                <input
                  type="checkbox"
                  checked={enableSecretRedaction}
                  onChange={(e) => setEnableSecretRedaction(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-slate-800 cursor-pointer">
                <span className="font-medium">Sliding-Window Rate Limit Guard (60 req/min)</span>
                <input
                  type="checkbox"
                  checked={enableRateLimitGuard}
                  onChange={(e) => setEnableRateLimitGuard(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Generated Artifacts Viewer */}
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3">
              <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setActiveTab('codex-toml')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'codex-toml'
                      ? 'bg-blue-700 text-white'
                      : 'text-zinc-700 hover:text-zinc-950'
                  }`}
                >
                  Codex CLI (config.toml)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('mcp-json')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'mcp-json'
                      ? 'bg-blue-700 text-white'
                      : 'text-zinc-700 hover:text-zinc-950'
                  }`}
                >
                  Standard (.mcp.json)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('stdio-script')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'stdio-script'
                      ? 'bg-blue-700 text-white'
                      : 'text-zinc-700 hover:text-zinc-950'
                  }`}
                >
                  Stdio Server (.ts)
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-2.5 py-1.5 text-xs font-semibold text-white bg-zinc-950 hover:bg-zinc-800 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download File
                </button>
              </div>
            </div>

            <pre className="p-4 bg-[#0D1117] text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed max-h-[340px]">
              <code>{displayedCode}</code>
            </pre>
          </div>

          <div className="pt-3 border-t border-zinc-100 text-xs text-zinc-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Per-User Key Isolation: Each user passes their own Claude key via <code className="font-mono">--api-key</code> or Connector Bearer header—no shared server key or <code className="font-mono">.env</code> required.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
