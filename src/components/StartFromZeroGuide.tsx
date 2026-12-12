import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Play,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Circle,
  GitBranch,
} from 'lucide-react';
import { normalizeGitHubRepoSlug } from '../mcp/protocol';

type TargetClient = 'chatgpt' | 'claude' | 'codex';

interface StartFromZeroGuideProps {
  repoSlug: string;
  detectedRepoSlug: string;
  publicOrigin: string;
  onRepoSlugChange: (raw: string) => void;
  onOpenGitHubPackage: () => void;
  onOpenArena: () => void;
  onTraceRecorded: () => void;
}

interface HandshakeResult {
  ok: boolean;
  latencyMs: number;
  toolNames: string[];
  protocolVersion: string;
  errorMessage?: string;
}

const FIRST_PROMPTS = [
  {
    id: 'prompt-self-improve',
    title: 'Recursive AI-to-AI Code Upgrade',
    useCase: 'ChatGPT drafts, Claude Opus 4.1 critiques & hardens',
    prompt:
      'Draft an async rate limiter in TypeScript, then call the claude_self_improve MCP tool using claude-opus-4-1 for 2 passes so you and Claude critique race conditions and edge cases together before giving me the final version.',
  },
  {
    id: 'prompt-security-audit',
    title: 'Peer Security & Injection Audit',
    useCase: 'Second-opinion code review inside your chat',
    prompt:
      'Use the claude_code_review MCP tool with claude-sonnet-4-5 to audit my Express authentication route for SQL injection, timing leaks, and broken access checks, then apply every critical fix.',
  },
  {
    id: 'prompt-debate',
    title: 'Adversarial Architecture Consensus',
    useCase: 'Two AIs stress-testing a system design decision',
    prompt:
      'Run claude_consensus_debate on whether we should use Postgres LISTEN/NOTIFY or Redis Streams for our job queue. Show me both perspectives and give me the verified consensus plan.',
  },
];

const FAQ_ITEMS = [
  {
    id: 'faq-key',
    question: 'Do I need to put my API key in a .env file or share one server key?',
    answer:
      'No. Every user supplies their own Anthropic API key when adding the MCP. For remote ChatGPT or Claude connectors, paste your key into the Connector Bearer Token field (or call set_claude_api_key once in chat). For local stdio setups, pass it directly via --api-key YOUR_KEY.',
  },
  {
    id: 'faq-chatgpt-visibility',
    question: 'I added the URL in ChatGPT Connectors, why do I not see the Claude tools yet?',
    answer:
      'Make sure your connector points to either the Streamable HTTP endpoint (/mcp) or the SSE endpoint (/sse) over HTTPS, then start a new chat and enable the connector under the tools menu. You can test the live endpoint right now using Step 04 above.',
  },
  {
    id: 'faq-models',
    question: 'Which Claude models can I switch between inside ChatGPT or Codex?',
    answer:
      'You can specify claude-sonnet-4-5 (fast balanced default), claude-opus-4-1 (deep reasoning & security audits), claude-3-7-sonnet-latest (extended thinking), or claude-3-5-haiku-latest (ultra-low latency) in any prompt or --model flag.',
  },
];

export const StartFromZeroGuide: React.FC<StartFromZeroGuideProps> = ({
  repoSlug,
  detectedRepoSlug,
  publicOrigin,
  onRepoSlugChange,
  onOpenGitHubPackage,
  onOpenArena,
  onTraceRecorded,
}) => {
  const [targetClient, setTargetClient] = useState<TargetClient>('chatgpt');
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isTestingHandshake, setIsTestingHandshake] = useState<boolean>(false);
  const [handshakeResult, setHandshakeResult] = useState<HandshakeResult | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq-key');
  const [repoInput, setRepoInput] = useState<string>(repoSlug);

  useEffect(() => {
    setRepoInput(repoSlug);
  }, [repoSlug]);

  const origin = publicOrigin || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  const httpEndpoint = `${origin}/mcp`;
  const sseEndpoint = `${origin}/sse`;
  const effectiveSlug = repoSlug || '<your-username>/claude-bridge-mcp';
  const repoFolder = repoSlug ? repoSlug.split('/')[1] : 'claude-bridge-mcp';
  const isCustomRepoBound = Boolean(repoSlug);

  const completedCount = Object.values(completedSteps).filter(Boolean).length;

  const toggleStep = (stepNum: number) => {
    setCompletedSteps((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  };

  const handleRepoInputChange = (value: string) => {
    const normalized = normalizeGitHubRepoSlug(value);
    const looksLikeFullUrl = /^(https?:\/\/|git@github\.com:)/i.test(value.trim());
    setRepoInput(looksLikeFullUrl && normalized ? normalized : value);
    if (normalized || value.trim() === '') {
      onRepoSlugChange(normalized);
    }
  };

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const runLiveHandshakeTest = async () => {
    setIsTestingHandshake(true);
    const t0 = performance.now();
    try {
      const initRes = await fetch('/mcp', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-mcp-agent': 'onboarding-zero-check/1.2',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2024-11-05',
            clientInfo: { name: `${targetClient}-onboarding-check`, version: '1.0.0' },
          },
        }),
      });
      const initData = await initRes.json();

      const toolsRes = await fetch('/mcp', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-mcp-agent': 'onboarding-zero-check/1.2',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/list',
          params: {},
        }),
      });
      const toolsData = await toolsRes.json();
      const elapsed = Math.max(1, Math.round(performance.now() - t0));

      const names: string[] = Array.isArray(toolsData?.result?.tools)
        ? toolsData.result.tools.map((t: { name: string }) => t.name)
        : [];

      setHandshakeResult({
        ok: initRes.ok && toolsRes.ok && names.length > 0,
        latencyMs: elapsed,
        toolNames: names,
        protocolVersion: initData?.result?.protocolVersion || '2024-11-05',
      });
      setCompletedSteps((prev) => ({ ...prev, 4: true }));
      onTraceRecorded();
    } catch (err: unknown) {
      setHandshakeResult({
        ok: false,
        latencyMs: Math.round(performance.now() - t0),
        toolNames: [],
        protocolVersion: '2024-11-05',
        errorMessage: err instanceof Error ? err.message : 'Handshake request failed',
      });
    } finally {
      setIsTestingHandshake(false);
    }
  };

  const step2Command =
    targetClient === 'chatgpt'
      ? `# Option A (Fastest): Connect ChatGPT directly to this live MCP server\nStreamable HTTP URL: ${httpEndpoint}\nSSE Connector URL:   ${sseEndpoint}\n\n# Option B (Self-Host from your connected GitHub repo):\ngit clone https://github.com/${effectiveSlug}.git\ncd ${repoFolder} && npm install\nnpx tsx bin/claude-bridge-mcp.ts --http --port 3333\n\n# Option C (1-Click Docker Container):\ndocker build -t claude-bridge-mcp . && docker run -p 3333:3333 claude-bridge-mcp`
      : `git clone https://github.com/${effectiveSlug}.git\ncd ${repoFolder}\nnpm install`;

  const step3Snippet =
    targetClient === 'chatgpt'
      ? `# Inside ChatGPT App -> Settings -> Connectors -> Add Custom MCP Server\nName:           Claude Bridge\nMCP Server URL: ${httpEndpoint}\nAuthentication: Bearer Token\nToken Value:    sk-ant-YOUR_PERSONAL_CLAUDE_KEY\n\n# Or connect without a header, then tell ChatGPT in chat:\n# "Call set_claude_api_key with my Anthropic API key"`
      : targetClient === 'claude'
        ? `# 1-Line Claude Code CLI Command (paste your own key after --api-key):\nclaude mcp add claude-bridge -- npx -y tsx ./${repoFolder}/bin/claude-bridge-mcp.ts --api-key sk-ant-YOUR_KEY\n\n# Or paste into claude_desktop_config.json:\n{\n  "mcpServers": {\n    "claude-bridge": {\n      "command": "npx",\n      "args": [\n        "-y", "tsx", "/ABSOLUTE/PATH/TO/${repoFolder}/bin/claude-bridge-mcp.ts",\n        "--api-key", "sk-ant-YOUR_KEY",\n        "--model", "claude-sonnet-4-5"\n      ]\n    }\n  }\n}`
        : `# Open ~/.codex/config.toml and paste this block with your personal API key:\n[mcp_servers.claude_bridge]\ncommand = "npx"\nargs = [\n  "-y",\n  "tsx",\n  "/ABSOLUTE/PATH/TO/${repoFolder}/bin/claude-bridge-mcp.ts",\n  "--api-key",\n  "sk-ant-YOUR_KEY",\n  "--model",\n  "claude-sonnet-4-5"\n]`;

  const step4CliTest =
    targetClient === 'chatgpt'
      ? `curl -X POST ${httpEndpoint} \\\n  -H "Content-Type: application/json" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`
      : `echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | \\\n  npx -y tsx ./${repoFolder}/bin/claude-bridge-mcp.ts --api-key sk-ant-YOUR_KEY`;

  return (
    <section
      id="start-from-zero"
      aria-label="How to Use This MCP From Zero"
      className="space-y-12"
    >
      {/* Editorial Section Header + Platform Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-zinc-200 pb-6">
        <div className="max-w-xl space-y-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono text-zinc-500">
            <span>Zero-to-Working Guide</span>
            <span aria-hidden="true">·</span>
            <span>5 Minutes</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums text-zinc-800 font-medium">
              {completedCount} of 5 steps completed
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-zinc-950 font-display tracking-tight" style={{ textWrap: 'balance' }}>
            How to Use This MCP From Zero
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Pick your AI app below and follow the five steps in order. Every user enters their own Claude API key when adding the connector—no <code className="font-mono text-xs text-zinc-900">.env</code> files needed.
          </p>
        </div>

        {/* Interactive Target AI App Switcher */}
        <div
          role="tablist"
          aria-label="Select AI Client App"
          className="inline-flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg self-start lg:self-end"
        >
          {(
            [
              { id: 'chatgpt', label: 'ChatGPT App' },
              { id: 'claude', label: 'Claude Code & Desktop' },
              { id: 'codex', label: 'OpenAI Codex CLI' },
            ] as const
          ).map((tab) => {
            const active = targetClient === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTargetClient(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-zinc-950 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-950'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Connected GitHub Repository Binding Bar */}
      <div className="bg-white border border-zinc-200 rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <GitBranch className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <label htmlFor="connected-github-repo" className="block text-xs font-semibold text-zinc-950">
              Connected GitHub Repository
            </label>
            <p className="text-xs text-zinc-500 mt-0.5">
              {detectedRepoSlug
                ? `Auto-detected from repository metadata (${detectedRepoSlug}). Edit below to target another fork.`
                : 'Paste your GitHub repo URL or owner/repo once to personalize every clone, Docker, and README command.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          <div className="flex items-center bg-[#F8F9FA] border border-zinc-300 rounded-lg focus-within:ring-2 focus-within:ring-blue-700 focus-within:border-blue-700 overflow-hidden w-full md:w-96">
            <span className="pl-3 pr-1.5 text-xs font-mono text-zinc-500 select-none whitespace-nowrap">
              github.com/
            </span>
            <input
              id="connected-github-repo"
              type="text"
              value={repoInput}
              onChange={(e) => handleRepoInputChange(e.target.value)}
              placeholder="owner/claude-bridge-mcp"
              aria-label="Connected GitHub repository owner and name"
              className="w-full py-2 pr-3 text-xs font-mono text-zinc-950 bg-transparent focus:outline-none"
            />
          </div>
          {isCustomRepoBound && (
            <button
              type="button"
              onClick={() => handleRepoInputChange('')}
              className="px-2.5 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-950 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Numbered Editorial Steps 01 -> 05 */}
      <ol className="divide-y divide-zinc-200 bg-white border border-zinc-200 rounded-xl overflow-hidden">
        {/* STEP 01 */}
        <li className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleStep(1)}
                aria-label={completedSteps[1] ? 'Mark Step 1 incomplete' : 'Mark Step 1 complete'}
                className="text-zinc-400 hover:text-blue-700 transition-colors cursor-pointer shrink-0"
              >
                {completedSteps[1] ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                ) : (
                  <Circle className="w-5 h-5" />
                )}
              </button>
              <span className="text-xs font-mono font-semibold text-blue-700">Step 01</span>
              <span className="text-xs text-zinc-400" aria-hidden="true">·</span>
              <span className="text-xs text-zinc-500">1 minute</span>
            </div>
            <h3 className="text-lg font-semibold text-zinc-950 font-display">
              01. Create Your Personal Claude API Key
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Every person using this MCP authenticates directly with Anthropic using their own key. Sign in to the Anthropic Console, open <strong>API Keys</strong>, click <strong>Create Key</strong>, and copy the key starting with <code className="font-mono text-xs text-zinc-900">sk-ant-</code>.
            </p>
            <div className="pt-1">
              <a
                href="https://console.anthropic.com/settings/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-4"
              >
                Open Anthropic Console API Keys
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#F8F9FA] border border-zinc-200 rounded-lg p-5 space-y-3">
            <div className="text-xs font-semibold text-zinc-900">
              How Your Key Is Handled
            </div>
            <ul className="space-y-2 text-xs text-zinc-600 leading-relaxed">
              <li>
                <strong className="text-zinc-900">Per-User Isolation:</strong> Your key is never stored in the GitHub repository or shared with other users.
              </li>
              <li>
                <strong className="text-zinc-900">Automatic Redaction:</strong> All JSON-RPC responses and error logs scrub <code className="font-mono">sk-ant-*</code> and <code className="font-mono">Bearer</code> tokens before reaching your chat transcript.
              </li>
              <li>
                <strong className="text-zinc-900">Zero .env Required:</strong> You enter your key directly in Step 03 when adding the MCP to {targetClient === 'chatgpt' ? 'ChatGPT' : targetClient === 'claude' ? 'Claude' : 'Codex'}.
              </li>
            </ul>
          </div>
        </li>

        {/* STEP 02 */}
        <li className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleStep(2)}
                aria-label={completedSteps[2] ? 'Mark Step 2 incomplete' : 'Mark Step 2 complete'}
                className="text-zinc-400 hover:text-blue-700 transition-colors cursor-pointer shrink-0"
              >
                {completedSteps[2] ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                ) : (
                  <Circle className="w-5 h-5" />
                )}
              </button>
              <span className="text-xs font-mono font-semibold text-blue-700">Step 02</span>
              <span className="text-xs text-zinc-400" aria-hidden="true">·</span>
              <span className="text-xs text-zinc-500">
                {targetClient === 'chatgpt' ? 'Hosted URL or Self-Host' : 'Local GitHub Package'}
              </span>
            </div>
            <h3 className="text-lg font-semibold text-zinc-950 font-display">
              {targetClient === 'chatgpt'
                ? '02. Grab the Connector URL or Self-Host the Repo'
                : '02. Clone the GitHub Repository Locally'}
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              {targetClient === 'chatgpt'
                ? 'For ChatGPT Custom Connectors, you can point directly to the live /mcp or /sse URL right now—or clone the GitHub package and run it with --http on your own machine or cloud host.'
                : 'Clone the repository once on your machine and install dependencies. The standalone CLI entry point lives at bin/claude-bridge-mcp.ts and runs over sub-millisecond stdio pipes.'}
            </p>
            <button
              type="button"
              onClick={onOpenGitHubPackage}
              className="text-xs font-semibold text-zinc-800 hover:text-blue-700 underline underline-offset-4 cursor-pointer"
            >
              Browse &amp; download repository files
            </button>
          </div>

          <div className="lg:col-span-7 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span className="font-mono">
                {targetClient === 'chatgpt' ? 'Connector Endpoints / Self-Host CLI' : 'Terminal Commands'}
              </span>
              <button
                type="button"
                onClick={() => copyText('step2-cmd', step2Command)}
                className="px-2.5 py-1 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'step2-cmd' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 bg-[#0D1117] text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed">
              <code>{step2Command}</code>
            </pre>
          </div>
        </li>

        {/* STEP 03 */}
        <li className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleStep(3)}
                aria-label={completedSteps[3] ? 'Mark Step 3 incomplete' : 'Mark Step 3 complete'}
                className="text-zinc-400 hover:text-blue-700 transition-colors cursor-pointer shrink-0"
              >
                {completedSteps[3] ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                ) : (
                  <Circle className="w-5 h-5" />
                )}
              </button>
              <span className="text-xs font-mono font-semibold text-blue-700">Step 03</span>
              <span className="text-xs text-zinc-400" aria-hidden="true">·</span>
              <span className="text-xs text-zinc-500">Enter Your Key</span>
            </div>
            <h3 className="text-lg font-semibold text-zinc-950 font-display">
              {targetClient === 'chatgpt'
                ? '03. Add the MCP Connector Inside ChatGPT App'
                : targetClient === 'claude'
                  ? '03. Add the MCP Inside Claude Code or Desktop'
                  : '03. Register the MCP in OpenAI Codex CLI'}
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              {targetClient === 'chatgpt'
                ? 'Open Settings → Connectors → Add Custom MCP Server in the ChatGPT app. Paste the /mcp URL and enter your personal Claude API key in the Bearer Token box (or bind it inside chat using set_claude_api_key).'
                : targetClient === 'claude'
                  ? 'Run the single claude mcp add command with your personal key after --api-key, or add the JSON block to claude_desktop_config.json and restart Claude Desktop.'
                  : 'Open ~/.codex/config.toml and paste the server block with your personal key passed to --api-key. Restart Codex CLI and it will automatically discover all Claude tools.'}
            </p>
          </div>

          <div className="lg:col-span-7 space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span className="font-mono">
                {targetClient === 'chatgpt'
                  ? 'ChatGPT Custom Connector Fields'
                  : targetClient === 'claude'
                    ? 'Claude Code CLI / claude_desktop_config.json'
                    : '~/.codex/config.toml'}
              </span>
              <button
                type="button"
                onClick={() => copyText('step3-cfg', step3Snippet)}
                className="px-2.5 py-1 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'step3-cfg' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Config
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 bg-[#0D1117] text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed">
              <code>{step3Snippet}</code>
            </pre>
          </div>
        </li>

        {/* STEP 04 */}
        <li className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleStep(4)}
                aria-label={completedSteps[4] ? 'Mark Step 4 incomplete' : 'Mark Step 4 complete'}
                className="text-zinc-400 hover:text-blue-700 transition-colors cursor-pointer shrink-0"
              >
                {completedSteps[4] ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                ) : (
                  <Circle className="w-5 h-5" />
                )}
              </button>
              <span className="text-xs font-mono font-semibold text-blue-700">Step 04</span>
              <span className="text-xs text-zinc-400" aria-hidden="true">·</span>
              <span className="text-xs text-zinc-500">Live Verification</span>
            </div>
            <h3 className="text-lg font-semibold text-zinc-950 font-display">
              04. Verify the MCP Handshake &amp; Tool Discovery
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Before running a full prompt, verify that the MCP server responds to <code className="font-mono text-xs text-zinc-900">initialize</code> and <code className="font-mono text-xs text-zinc-900">tools/list</code>. Click the button below to test this server live, or run the command in your terminal.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={runLiveHandshakeTest}
                disabled={isTestingHandshake}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {isTestingHandshake ? 'Verifying MCP Endpoint...' : 'Run Live Handshake Test'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-500">
              <span className="font-mono">Verification Command</span>
              <button
                type="button"
                onClick={() => copyText('step4-test', step4CliTest)}
                className="px-2.5 py-1 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'step4-test' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 bg-[#0D1117] text-zinc-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed">
              <code>{step4CliTest}</code>
            </pre>

            {handshakeResult && (
              <div
                role="status"
                className={`p-4 rounded-lg border text-xs space-y-2 ${
                  handshakeResult.ok
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                  <span className="font-semibold">
                    {handshakeResult.ok
                      ? `Verified MCP ${handshakeResult.protocolVersion} · ${handshakeResult.toolNames.length} tools discovered`
                      : `Verification failed: ${handshakeResult.errorMessage}`}
                  </span>
                  <span className="tabular-nums">{handshakeResult.latencyMs} ms</span>
                </div>
                {handshakeResult.ok && (
                  <div className="font-mono text-emerald-800">
                    Tools ready: {handshakeResult.toolNames.join(' · ')}
                  </div>
                )}
              </div>
            )}
          </div>
        </li>

        {/* STEP 05 */}
        <li className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleStep(5)}
                aria-label={completedSteps[5] ? 'Mark Step 5 incomplete' : 'Mark Step 5 complete'}
                className="text-zinc-400 hover:text-blue-700 transition-colors cursor-pointer shrink-0"
              >
                {completedSteps[5] ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                ) : (
                  <Circle className="w-5 h-5" />
                )}
              </button>
              <span className="text-xs font-mono font-semibold text-blue-700">Step 05</span>
              <span className="text-xs text-zinc-400" aria-hidden="true">·</span>
              <span className="text-xs text-zinc-500">Start Collaborating</span>
            </div>
            <h3 className="text-lg font-semibold text-zinc-950 font-display">
              05. Paste Your First AI-to-AI Prompt
            </h3>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Once connected, ChatGPT or Codex automatically decides when to invoke Claude—or you can explicitly instruct it to run a multi-pass self-improvement loop. Copy any starter prompt on the right, or try the loop live in the simulator.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenArena}
                className="px-4 py-2 text-xs font-semibold text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                Try Self-Improvement Simulator
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            {FIRST_PROMPTS.map((item) => (
              <div
                key={item.id}
                className="p-4 bg-[#F8F9FA] border border-zinc-200 rounded-lg space-y-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-zinc-950">{item.title}</div>
                    <div className="text-xs text-zinc-500">{item.useCase}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(item.id, item.prompt)}
                    className="px-2.5 py-1 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Prompt
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs font-mono text-zinc-700 leading-relaxed bg-white border border-zinc-200/80 rounded-md p-3">
                  &ldquo;{item.prompt}&rdquo;
                </p>
              </div>
            ))}
          </div>
        </li>
      </ol>

      {/* Common Setup Questions (Clean Accessible Disclosures) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
        <div className="lg:col-span-4 space-y-2">
          <h3 className="text-lg font-bold text-zinc-950 font-display">
            Quick Troubleshooting
          </h3>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Answers to the three most common questions when connecting ChatGPT, Claude, or Codex for the first time.
          </p>
        </div>

        <div className="lg:col-span-8 divide-y divide-zinc-200 border-t border-b border-zinc-200">
          {FAQ_ITEMS.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div key={faq.id} className="py-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer group"
                >
                  <span className="text-sm font-semibold text-zinc-950 group-hover:text-blue-700 transition-colors">
                    {faq.question}
                  </span>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <p className="text-sm text-zinc-600 leading-relaxed mt-2.5 pr-6">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
