import React, { useEffect, useState } from 'react';
import { Copy, Check, Download, Terminal, FileCode, GitBranch } from 'lucide-react';
import { normalizeGitHubRepoSlug } from '../mcp/protocol';

interface RepoFileEntry {
  path: string;
  description: string;
  language: string;
  content: string;
}

interface GitHubRepoExplorerProps {
  repoSlug: string;
  publicOrigin: string;
  onRepoSlugChange: (raw: string) => void;
}

export const GitHubRepoExplorer: React.FC<GitHubRepoExplorerProps> = ({
  repoSlug,
  publicOrigin,
  onRepoSlugChange,
}) => {
  const [files, setFiles] = useState<RepoFileEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('bin/claude-bridge-mcp.ts');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [repoInput, setRepoInput] = useState<string>(repoSlug);

  useEffect(() => {
    setRepoInput(repoSlug);
  }, [repoSlug]);

  const origin = publicOrigin || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  const sseConnectorUrl = `${origin}/sse`;
  const httpConnectorUrl = `${origin}/mcp`;
  const effectiveSlug = repoSlug || '<your-username>/claude-bridge-mcp';
  const repoFolder = repoSlug ? repoSlug.split('/')[1] : 'claude-bridge-mcp';

  useEffect(() => {
    fetch('/api/repo/files')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.files) && data.files.length > 0) {
          setFiles(data.files);
          setSelectedPath(data.files[0].path);
        }
      })
      .catch(() => {
        // Ignore transient fetch errors
      });
  }, []);

  const personalizeFileContent = (file: RepoFileEntry): string => {
    if (!repoSlug) return file.content;
    if (file.path === 'README.md') {
      return file.content
        .replace(/<your-username>\/claude-bridge-mcp/g, repoSlug)
        .replace(/https:\/\/<your-deployed-url>/g, origin)
        .replace(/cd claude-bridge-mcp/g, `cd ${repoFolder}`)
        .replace(/\/ABSOLUTE\/PATH\/TO\/claude-bridge-mcp\//g, `/ABSOLUTE/PATH/TO/${repoFolder}/`)
        .replace(/\/path\/to\/claude-bridge-mcp\//g, `/path/to/${repoFolder}/`);
    }
    return file.content;
  };

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const downloadFile = (filename: string, content: string) => {
    const cleanName = filename.split('/').pop() || filename;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = cleanName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const activeFile = files.find((f) => f.path === selectedPath) || files[0] || null;
  const activeFileContent = activeFile ? personalizeFileContent(activeFile) : '';

  const userMcpAddConfig = JSON.stringify(
    {
      mcpServers: {
        'claude-bridge': {
          command: 'npx',
          args: [
            '-y',
            'tsx',
            `/PATH/TO/${repoFolder}/bin/claude-bridge-mcp.ts`,
            '--api-key',
            'ENTER_YOUR_CLAUDE_API_KEY_HERE',
            '--model',
            'claude-sonnet-4-5',
          ],
        },
      },
    },
    null,
    2
  );

  const claudeCliOneLiner = `claude mcp add claude-bridge -- npx -y tsx ./${repoFolder}/bin/claude-bridge-mcp.ts --api-key ENTER_YOUR_CLAUDE_API_KEY_HERE`;

  return (
    <section aria-label="GitHub Project Files and ChatGPT App MCP Setup" className="space-y-6">
      {/* Connected Repository Binding Row */}
      <div className="bg-white border border-zinc-200 rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <GitBranch className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <label htmlFor="pkg-connected-repo" className="block text-xs font-semibold text-zinc-950">
              Target GitHub Repository ({effectiveSlug})
            </label>
            <p className="text-xs text-zinc-500 mt-0.5">
              Personalizes <code className="font-mono text-zinc-800">README.md</code>, clone paths, and config exports automatically.
            </p>
          </div>
        </div>
        <div className="flex items-center bg-[#F8F9FA] border border-zinc-300 rounded-lg focus-within:ring-2 focus-within:ring-blue-700 focus-within:border-blue-700 overflow-hidden w-full md:w-96 shrink-0">
          <span className="pl-3 pr-1.5 text-xs font-mono text-zinc-500 select-none whitespace-nowrap">
            github.com/
          </span>
          <input
            id="pkg-connected-repo"
            type="text"
            value={repoInput}
            onChange={(e) => {
              const raw = e.target.value;
              const normalized = normalizeGitHubRepoSlug(raw);
              const looksLikeFullUrl = /^(https?:\/\/|git@github\.com:)/i.test(raw.trim());
              setRepoInput(looksLikeFullUrl && normalized ? normalized : raw);
              if (normalized || raw.trim() === '') {
                onRepoSlugChange(normalized);
              }
            }}
            placeholder="owner/claude-bridge-mcp"
            className="w-full py-2 pr-3 text-xs font-mono text-zinc-950 bg-transparent focus:outline-none"
          />
        </div>
      </div>

      {/* Step-by-Step Per-User API Key Setup Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Mode 1: Remote Connector in ChatGPT / Claude */}
        <div className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-blue-700 font-semibold">
                Method 01 · Remote MCP Connector
              </span>
              <span className="text-xs font-mono text-zinc-500">Per-User Key on Add</span>
            </div>
            <h2 className="text-lg font-bold text-zinc-950 font-display">
              Every User Enters Their Own Key When Adding the Connector
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              When a user adds your MCP URL inside <strong>ChatGPT / Claude → Settings → Connectors → Add Custom MCP Server</strong>, they paste their own Claude API key directly in the Connector&apos;s <strong>Bearer Token / API Key</strong> field (or call <code className="font-mono text-xs text-zinc-900">set_claude_api_key</code> in chat):
            </p>

            <div className="space-y-2.5 pt-1">
              <div className="p-3 bg-[#F8F9FA] border border-zinc-200 rounded-lg flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-zinc-500">Streamable HTTP MCP URL</div>
                  <div className="text-xs font-mono font-semibold text-zinc-950 truncate mt-0.5">
                    {httpConnectorUrl}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('http-url', httpConnectorUrl)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === 'http-url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'http-url' ? 'Copied /mcp URL' : 'Copy /mcp URL'}
                </button>
              </div>

              <div className="p-3 bg-[#F8F9FA] border border-zinc-200 rounded-lg flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-zinc-500">SSE MCP Connector URL</div>
                  <div className="text-xs font-mono font-semibold text-zinc-950 truncate mt-0.5">
                    {sseConnectorUrl}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('sse-url', sseConnectorUrl)}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-800 bg-zinc-200 hover:bg-zinc-300 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === 'sse-url' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'sse-url' ? 'Copied /sse URL' : 'Copy /sse URL'}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-zinc-100 text-xs text-zinc-600">
            Tools exposed: <code className="font-mono text-zinc-900">set_claude_api_key</code> ·{' '}
            <code className="font-mono text-zinc-900">claude_ask</code> ·{' '}
            <code className="font-mono text-zinc-900">claude_self_improve</code> ·{' '}
            <code className="font-mono text-zinc-900">claude_code_review</code> ·{' '}
            <code className="font-mono text-zinc-900">claude_consensus_debate</code>
          </div>
        </div>

        {/* Mode 2: Local --api-key Flag When Adding in Claude / ChatGPT Desktop / Codex */}
        <div className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-zinc-700 font-semibold">
                Method 02 · Pass <code className="font-mono">--api-key</code> When Adding MCP
              </span>
              <span className="text-xs font-mono text-zinc-500">No .env Required</span>
            </div>
            <h2 className="text-lg font-bold text-zinc-950 font-display">
              Users Pass Their Key Right in the Add-MCP Command or Config
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              No environment files needed—every user simply puts their own key right after <code className="font-mono text-xs text-zinc-900">--api-key</code> when adding your MCP in Claude, ChatGPT Desktop, or Codex:
            </p>

            <div className="p-2.5 bg-[#0D1117] text-zinc-100 rounded-lg text-xs font-mono flex items-center justify-between gap-2">
              <code className="truncate">{claudeCliOneLiner}</code>
              <button
                type="button"
                onClick={() => copyText('cli-add', claudeCliOneLiner)}
                className="px-2.5 py-1 text-xs font-sans font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded shrink-0 cursor-pointer"
              >
                {copiedId === 'cli-add' ? 'Copied' : 'Copy'}
              </button>
            </div>

            <pre className="p-3.5 bg-[#0D1117] text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed">
              <code>{userMcpAddConfig}</code>
            </pre>
          </div>

          <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
            <span className="text-xs text-zinc-500 font-mono">
              Supports --api-key, Bearer header, &amp; set_claude_api_key tool
            </span>
            <button
              type="button"
              onClick={() => copyText('desktop-json', userMcpAddConfig)}
              className="px-3 py-1.5 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedId === 'desktop-json' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedId === 'desktop-json' ? 'Copied Config' : 'Copy JSON Config'}
            </button>
          </div>
        </div>
      </div>

      {/* GitHub Repository File Explorer (Actual Files in Workspace) */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-200 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-zinc-700" />
              <h2 className="text-base font-bold text-zinc-950 font-display">
                GitHub Repository Package Files (<code className="font-mono text-sm">{repoFolder}</code>)
              </h2>
            </div>
            <p className="text-xs text-zinc-600 mt-0.5">
              Inspect, copy, or download the production GitHub package files—including the standalone CLI and Docker container.
            </p>
          </div>

          {activeFile && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyText(`file-${activeFile.path}`, activeFileContent)}
                className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedId === `file-${activeFile.path}` ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === `file-${activeFile.path}` ? 'Copied File' : `Copy ${activeFile.path}`}
              </button>
              <button
                type="button"
                onClick={() => downloadFile(activeFile.path, activeFileContent)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-zinc-950 hover:bg-zinc-800 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download {activeFile.path.split('/').pop()}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* File Tree List */}
          <div className="lg:col-span-4 space-y-2">
            {files.map((file) => {
              const isSelected = file.path === selectedPath;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-700 text-zinc-950'
                      : 'bg-[#F8F9FA] border-zinc-200 text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold text-zinc-950">
                    <FileCode className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span className="truncate">{file.path}</span>
                  </div>
                  <p className="text-xs text-zinc-600 mt-1 leading-snug">{file.description}</p>
                </button>
              );
            })}
          </div>

          {/* Code Viewer */}
          <div className="lg:col-span-8">
            {activeFile ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-zinc-500">
                  <span>File: /{activeFile.path}</span>
                  <span>{activeFileContent.split('\n').length} lines</span>
                </div>
                <pre
                  className={`p-4 bg-[#0D1117] text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed max-h-[420px] ${
                    activeFile.language === 'markdown' ? 'whitespace-pre-wrap break-words' : ''
                  }`}
                >
                  <code>{activeFileContent}</code>
                </pre>
              </div>
            ) : (
              <div className="p-8 bg-[#F8F9FA] border border-zinc-200 rounded-lg text-center text-xs text-zinc-500">
                Loading repository files...
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
