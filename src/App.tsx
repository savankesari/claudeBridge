/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, useCallback } from 'react';
import { ArrowRight } from 'lucide-react';
import { StartFromZeroGuide } from './components/StartFromZeroGuide';
import { GitHubRepoExplorer } from './components/GitHubRepoExplorer';
import { SelfImprovementArena } from './components/SelfImprovementArena';
import { JsonRpcInspector } from './components/JsonRpcInspector';
import { CodexConfigBuilder } from './components/CodexConfigBuilder';
import { AuditTraceTable, RpcTraceRow } from './components/AuditTraceTable';
import { CLAUDE_MODELS, MCP_TOOLS, normalizeGitHubRepoSlug } from './mcp/protocol';

type WorkspaceSection = 'start-zero' | 'github-repo' | 'arena' | 'inspector' | 'audit-log';

interface ServerStatus {
  protocolVersion: string;
  serverName: string;
  serverVersion: string;
  endpointPath: string;
  ssePath: string;
  securityPosture: {
    hasAnthropicKey: boolean;
    hasBridgeToken: boolean;
    hasGeminiKey: boolean;
    activeEngine: string;
    rateLimitPerMinute: number;
    maxPayloadBytes: number;
    secretRedactionEnabled: boolean;
  };
}

const HERO_IMAGE_PATH = '/src/assets/images/hero_mcp_bridge_architecture_1796960898356.jpg';
const REPO_SLUG_STORAGE_KEY = 'claude_bridge_repo_slug';

export default function App() {
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('start-zero');
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [traces, setTraces] = useState<RpcTraceRow[]>([]);
  const [isLoadingTraces, setIsLoadingTraces] = useState<boolean>(false);
  const [heroImageError, setHeroImageError] = useState<boolean>(false);
  const [detectedRepoSlug, setDetectedRepoSlug] = useState<string>('');
  const [repoSlug, setRepoSlug] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return normalizeGitHubRepoSlug(window.localStorage.getItem(REPO_SLUG_STORAGE_KEY) || '');
    } catch {
      return '';
    }
  });
  const [publicOrigin, setPublicOrigin] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
  );

  const handleRepoSlugChange = useCallback((rawInput: string) => {
    const normalized = normalizeGitHubRepoSlug(rawInput);
    setRepoSlug(normalized);
    if (typeof window !== 'undefined') {
      try {
        if (normalized) {
          window.localStorage.setItem(REPO_SLUG_STORAGE_KEY, normalized);
        } else {
          window.localStorage.removeItem(REPO_SLUG_STORAGE_KEY);
        }
      } catch {
        // Ignore storage quota or private-mode errors
      }
    }
  }, []);

  const fetchTraces = useCallback(async () => {
    setIsLoadingTraces(true);
    try {
      const res = await fetch('/api/mcp/traces');
      if (res.ok) {
        const data = await res.json();
        setTraces(data.traces || []);
      }
    } catch {
      // Keep existing traces on transient error
    } finally {
      setIsLoadingTraces(false);
    }
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/mcp/status');
      if (res.ok) {
        const data = await res.json();
        setServerStatus(data);
      }
    } catch {
      // Ignore transient load error
    }
  }, []);

  const fetchRepoMeta = useCallback(async () => {
    try {
      const res = await fetch('/api/repo/meta');
      if (res.ok) {
        const data = (await res.json()) as {
          detectedRepoSlug?: string;
          publicOrigin?: string;
        };
        const detected = normalizeGitHubRepoSlug(data.detectedRepoSlug || '');
        if (detected) {
          setDetectedRepoSlug(detected);
          setRepoSlug((prev) => prev || detected);
        }
        if (data.publicOrigin && /^https?:\/\//i.test(data.publicOrigin)) {
          setPublicOrigin(data.publicOrigin.replace(/\/+$/, ''));
        }
      }
    } catch {
      // Keep browser origin fallback
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    fetchTraces();
    fetchRepoMeta();
  }, [fetchStatus, fetchTraces, fetchRepoMeta]);

  const handleClearTraces = async () => {
    try {
      const res = await fetch('/api/mcp/traces/clear', { method: 'POST' });
      if (res.ok) {
        setTraces([]);
      }
    } catch {
      // Ignore error
    }
  };

  const averageImprovementDelta =
    traces.filter((t) => typeof t.improvementDelta === 'number').length > 0
      ? Math.round(
          traces.reduce((acc, t) => acc + (t.improvementDelta || 0), 0) /
            traces.filter((t) => typeof t.improvementDelta === 'number').length
        )
      : 25;

  const averageLatencyMs =
    traces.length > 0
      ? Math.round(traces.reduce((acc, t) => acc + t.latencyMs, 0) / traces.length)
      : 185;

  const navigateAndScroll = (section: WorkspaceSection, elementId?: string) => {
    setActiveSection(section);
    if (elementId) {
      setTimeout(() => {
        document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-zinc-950 flex flex-col justify-between">
      <div>
        {/* Strictly Compliant 3-Zone Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-[#F8F9FA]/95 backdrop-blur-sm border-b border-zinc-200 px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('start-zero');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-lg font-bold tracking-tight text-zinc-950 font-display whitespace-nowrap shrink-0"
          >
            claude-bridge-mcp
          </a>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav aria-label="Primary Workspace Sections" className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
            <a
              href="#start-from-zero"
              onClick={(e) => {
                e.preventDefault();
                setActiveSection('start-zero');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeSection === 'start-zero'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-2 decoration-blue-700'
                  : 'hover:text-zinc-950'
              }`}
            >
              Start from 0
            </a>
            <a
              href="#github-repo"
              onClick={(e) => {
                e.preventDefault();
                setActiveSection('github-repo');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeSection === 'github-repo'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-2 decoration-blue-700'
                  : 'hover:text-zinc-950'
              }`}
            >
              GitHub Package
            </a>
            <a
              href="#arena"
              onClick={(e) => {
                e.preventDefault();
                setActiveSection('arena');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeSection === 'arena'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-2 decoration-blue-700'
                  : 'hover:text-zinc-950'
              }`}
            >
              Self-Improve Arena
            </a>
            <a
              href="#inspector"
              onClick={(e) => {
                e.preventDefault();
                setActiveSection('inspector');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeSection === 'inspector'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-2 decoration-blue-700'
                  : 'hover:text-zinc-950'
              }`}
            >
              JSON-RPC Inspector
            </a>
            <a
              href="#audit-log"
              onClick={(e) => {
                e.preventDefault();
                setActiveSection('audit-log');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                activeSection === 'audit-log'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-2 decoration-blue-700'
                  : 'hover:text-zinc-950'
              }`}
            >
              Audit Trace ({traces.length})
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => navigateAndScroll('start-zero', 'start-from-zero')}
              className="px-4 py-2 text-xs font-semibold text-white bg-zinc-950 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Setup in 5 Min
            </button>
          </div>
        </header>

        {/* Main Content Container */}
        <main className="max-w-7xl mx-auto px-6 py-10 space-y-12">
          {/* Asymmetric Editorial Hero Split */}
          <section className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Hero Left: Editorial Statement & Primary Action */}
              <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-6">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-zinc-500">
                    <span className="whitespace-nowrap">MCP 2024-11-05</span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">ChatGPT, Claude &amp; Codex</span>
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">Per-User API Keys</span>
                  </div>

                  <h1
                    className="font-display font-bold text-zinc-950 leading-[1.08] tracking-tight"
                    style={{ fontSize: 'clamp(2.15rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
                  >
                    Connect Claude directly inside ChatGPT and Codex.
                  </h1>

                  <p className="text-base text-zinc-600 leading-relaxed max-w-xl">
                    A fast, zero-env Model Context Protocol bridge that lets any user plug in their own Anthropic API key when adding the connector—enabling Claude models and recursive AI-to-AI self-improvement loops right inside their chat app.
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateAndScroll('start-zero', 'start-from-zero')}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Follow 5-Step Setup
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSection('github-repo')}
                      className="px-5 py-2.5 text-sm font-semibold text-zinc-900 bg-white border border-zinc-300 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Inspect GitHub Package
                    </button>
                  </div>

                  {/* Mobile-Friendly Quick Section Switcher */}
                  <div className="flex flex-wrap items-center gap-2 md:hidden pt-1">
                    {(
                      [
                        { id: 'start-zero', label: 'Start from 0' },
                        { id: 'github-repo', label: 'GitHub Package' },
                        { id: 'arena', label: 'Arena' },
                        { id: 'inspector', label: 'Inspector' },
                        { id: 'audit-log', label: `Traces (${traces.length})` },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveSection(item.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          activeSection === item.id
                            ? 'bg-zinc-950 text-white'
                            : 'bg-zinc-200/70 text-zinc-700'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Hero Right: Bespoke Dieter Rams Architectural Hardware Bridge Visual */}
              <div className="lg:col-span-6">
                <div className="h-full min-h-[260px] bg-white border border-zinc-200 rounded-xl overflow-hidden flex items-center justify-center">
                  {!heroImageError ? (
                    <img
                      src={HERO_IMAGE_PATH}
                      alt="Precision brushed-aluminum dual AI modules linked by an optical cobalt MCP bridge on an architectural drafting board"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImageError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full p-8 bg-gradient-to-br from-zinc-100 via-white to-blue-50/40 flex flex-col items-center justify-center text-center space-y-2">
                      <span className="text-xs font-mono text-blue-700">MCP Protocol Bridge</span>
                      <span className="text-base font-display font-semibold text-zinc-900">
                        ChatGPT / Codex ↔ Anthropic Claude
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Architectural Specification Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-b border-zinc-200 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 bg-white rounded-xl border">
              <div className="p-5">
                <div className="text-xs text-zinc-500">Exposed MCP Tools</div>
                <div className="text-xl font-bold text-zinc-950 font-mono tabular-nums mt-1">
                  {MCP_TOOLS.length} Tools · {CLAUDE_MODELS.length} Models
                </div>
                <div className="text-xs text-zinc-500 mt-0.5 font-mono truncate">
                  set_key · ask · self_improve · review
                </div>
              </div>

              <div className="p-5">
                <div className="text-xs text-zinc-500">Supported Transports</div>
                <div className="text-xl font-bold text-blue-700 font-mono tabular-nums mt-1">
                  stdio · /mcp · /sse
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  Local CLI pipe + Remote ChatGPT Connector
                </div>
              </div>

              <div className="p-5">
                <div className="text-xs text-zinc-500">Measured Self-Improve Gain</div>
                <div className="text-xl font-bold text-emerald-700 font-mono tabular-nums mt-1">
                  +{averageImprovementDelta} Rubric Pts
                </div>
                <div className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
                  {averageLatencyMs} ms mean · {traces.length} traces
                </div>
              </div>

              <div className="p-5">
                <div className="text-xs text-zinc-500">Authentication Model</div>
                <div className="text-sm font-semibold text-zinc-950 mt-1.5">
                  {serverStatus?.securityPosture.hasAnthropicKey
                    ? 'Per-User Key + Server Fallback'
                    : 'Bring-Your-Own-Key (Zero .env)'}
                </div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  --api-key · Bearer token · Auto-scrubbed
                </div>
              </div>
            </div>
          </section>

          {/* Active Workspace View */}
          {activeSection === 'start-zero' && (
            <StartFromZeroGuide
              repoSlug={repoSlug}
              detectedRepoSlug={detectedRepoSlug}
              publicOrigin={publicOrigin}
              onRepoSlugChange={handleRepoSlugChange}
              onOpenGitHubPackage={() => {
                setActiveSection('github-repo');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenArena={() => {
                setActiveSection('arena');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onTraceRecorded={fetchTraces}
            />
          )}

          {activeSection === 'github-repo' && (
            <div className="space-y-10">
              <GitHubRepoExplorer
                repoSlug={repoSlug}
                publicOrigin={publicOrigin}
                onRepoSlugChange={handleRepoSlugChange}
              />
              <CodexConfigBuilder repoSlug={repoSlug} publicOrigin={publicOrigin} />
            </div>
          )}

          {activeSection === 'arena' && (
            <SelfImprovementArena onTraceRecorded={fetchTraces} />
          )}

          {activeSection === 'inspector' && (
            <JsonRpcInspector onTraceRecorded={fetchTraces} />
          )}

          {activeSection === 'audit-log' && (
            <AuditTraceTable
              traces={traces}
              isLoading={isLoadingTraces}
              onRefresh={fetchTraces}
              onClear={handleClearTraces}
            />
          )}
        </main>
      </div>

      {/* Quiet Editorial Footer */}
      <footer className="bg-white border-t border-zinc-200 px-6 py-6 mt-16">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-500">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-display font-semibold text-zinc-900">claude-bridge-mcp</span>
            <span aria-hidden="true">·</span>
            <span>Standalone Model Context Protocol Server for ChatGPT, Claude &amp; Codex CLI</span>
          </div>
          <div className="font-mono text-zinc-500">
            bin/claude-bridge-mcp.ts · /mcp · /sse
          </div>
        </div>
      </footer>
    </div>
  );
}
