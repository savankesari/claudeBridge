import React, { useState } from 'react';
import { Play, Copy, Check, RotateCcw, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import {
  CLAUDE_MODELS,
  ClaudeModelId,
  MCP_TOOLS,
  McpToolDefinition,
  SelfImprovementResult,
} from '../mcp/protocol';
import { WORKBENCH_PRESETS, WorkbenchScenarioPreset } from '../mcp/presets';

interface SelfImprovementArenaProps {
  onTraceRecorded: () => void;
}

export const SelfImprovementArena: React.FC<SelfImprovementArenaProps> = ({ onTraceRecorded }) => {
  const [selectedTool, setSelectedTool] = useState<McpToolDefinition['name']>('claude_self_improve');
  const [selectedModel, setSelectedModel] = useState<ClaudeModelId>('claude-sonnet-4-5');
  const [iterations, setIterations] = useState<number>(2);
  const [focusDimension, setFocusDimension] = useState<
    'correctness-and-security' | 'algorithmic-latency' | 'architectural-clarity' | 'edge-case-resilience'
  >('correctness-and-security');
  const [taskPrompt, setTaskPrompt] = useState<string>(WORKBENCH_PRESETS[0].taskPrompt);
  const [initialDraft, setInitialDraft] = useState<string>(WORKBENCH_PRESETS[0].initialDraft || '');
  const [language, setLanguage] = useState<string>('typescript');

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [result, setResult] = useState<SelfImprovementResult | null>(null);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(2);
  const [copiedArtifact, setCopiedArtifact] = useState<boolean>(false);

  const applyPreset = (preset: WorkbenchScenarioPreset) => {
    setValidationError(null);
    setSelectedTool(preset.toolName);
    setSelectedModel(preset.model);
    setTaskPrompt(preset.taskPrompt);
    setInitialDraft(preset.initialDraft || '');
    if (preset.iterations) setIterations(preset.iterations);
    if (preset.focusDimension) setFocusDimension(preset.focusDimension);
    if (preset.language) setLanguage(preset.language);
  };

  const handleRunTool = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedTask = taskPrompt.trim();
    const trimmedDraft = initialDraft.trim();

    if (selectedTool === 'claude_code_review' && !trimmedDraft && !trimmedTask) {
      setValidationError('Please provide source code or a task prompt to audit.');
      return;
    }
    if (!trimmedTask) {
      setValidationError('Primary task prompt cannot be empty. Enter a task or load a scenario preset.');
      return;
    }

    setIsRunning(true);
    try {
      const rpcArguments: Record<string, unknown> = {
        model: selectedModel,
      };

      if (selectedTool === 'claude_self_improve') {
        rpcArguments.task = trimmedTask;
        rpcArguments.initialDraft = trimmedDraft || trimmedTask;
        rpcArguments.iterations = iterations;
        rpcArguments.focusDimension = focusDimension;
      } else if (selectedTool === 'claude_code_review') {
        rpcArguments.code = trimmedDraft || trimmedTask;
        rpcArguments.language = language;
      } else if (selectedTool === 'claude_consensus_debate') {
        rpcArguments.proposition = trimmedTask;
      } else {
        rpcArguments.prompt = trimmedTask;
      }

      const response = await fetch('/api/mcp', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-mcp-agent': 'codex-workbench-ui/1.2',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: {
            name: selectedTool,
            arguments: rpcArguments,
          },
        }),
      });

      const payload = await response.json();
      if (!response.ok || payload.error) {
        setValidationError(payload.error?.message || 'MCP tool invocation failed.');
      } else if (payload.result?._meta) {
        const meta: SelfImprovementResult = payload.result._meta;
        setResult(meta);
        setActiveStepIndex(Math.max(0, meta.steps.length - 2));
        onTraceRecorded();
      }
    } catch (err: unknown) {
      setValidationError(err instanceof Error ? err.message : 'Network error calling /api/mcp');
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopyArtifact = async () => {
    if (!result?.finalArtifact) return;
    await navigator.clipboard.writeText(result.finalArtifact);
    setCopiedArtifact(true);
    setTimeout(() => setCopiedArtifact(false), 1800);
  };

  const arenaTools = MCP_TOOLS.filter(
    (t) => t.name !== 'set_claude_api_key' && t.name !== 'claude_query'
  );
  const activeToolDef = MCP_TOOLS.find((t) => t.name === selectedTool) ?? arenaTools[0];

  return (
    <section aria-label="AI-to-AI Self-Improvement Workbench" className="space-y-6">
      {/* Scenario Presets Bar */}
      <div className="bg-white border border-zinc-200 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-950 font-display">
              AI-to-AI Collaboration &amp; Self-Improvement Scenarios
            </h2>
            <p className="text-xs text-zinc-600 mt-0.5">
              Load a real ChatGPT/Codex-to-Claude MCP task or enter custom code and reasoning below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {WORKBENCH_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {preset.title}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Two-Column Split: Left Configuration & Input / Right Self-Improvement Convergence Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: MCP Tool Call Builder */}
        <form
          onSubmit={handleRunTool}
          className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between space-y-5"
        >
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-zinc-800">
                  1. Select MCP Tool Endpoint
                </label>
                <span className="text-xs font-mono text-zinc-500">method: tools/call</span>
              </div>
              <div
                role="group"
                aria-label="MCP Tool Selector"
                className="grid grid-cols-2 gap-1.5 mt-2 p-1 bg-zinc-100 rounded-lg"
              >
                {arenaTools.map((tool) => {
                  const active = selectedTool === tool.name;
                  return (
                    <button
                      key={tool.name}
                      type="button"
                      onClick={() => {
                        setSelectedTool(tool.name);
                        setValidationError(null);
                      }}
                      className={`px-3 py-2 text-xs font-mono font-medium rounded-md transition-colors text-left truncate ${
                        active
                          ? 'bg-white text-blue-700 shadow-xs border border-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tool.name}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {activeToolDef.description}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="claude-model-select" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  2. Target Claude Model
                </label>
                <select
                  id="claude-model-select"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value as ClaudeModelId)}
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {CLAUDE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.tier})
                    </option>
                  ))}
                </select>
              </div>

              {selectedTool === 'claude_self_improve' ? (
                <div>
                  <label htmlFor="iterations-select" className="block text-xs font-semibold text-slate-800 mb-1.5">
                    3. Recursive Critique Passes
                  </label>
                  <select
                    id="iterations-select"
                    value={iterations}
                    onChange={(e) => setIterations(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value={1}>1 Pass (Fast Critique + Synthesis)</option>
                    <option value={2}>2 Passes (Standard Convergence)</option>
                    <option value={3}>3 Passes (Deep Formal Verification)</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="language-select" className="block text-xs font-semibold text-slate-800 mb-1.5">
                    3. Artifact Language
                  </label>
                  <select
                    id="language-select"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="typescript">TypeScript / Node.js</option>
                    <option value="python">Python 3.12</option>
                    <option value="rust">Rust</option>
                    <option value="go">Go</option>
                    <option value="sql">PostgreSQL</option>
                  </select>
                </div>
              )}
            </div>

            {selectedTool === 'claude_self_improve' && (
              <div>
                <label htmlFor="focus-dimension-select" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Optimization Axis
                </label>
                <select
                  id="focus-dimension-select"
                  value={focusDimension}
                  onChange={(e) =>
                    setFocusDimension(
                      e.target.value as
                        | 'correctness-and-security'
                        | 'algorithmic-latency'
                        | 'architectural-clarity'
                        | 'edge-case-resilience'
                    )
                  }
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="correctness-and-security">Correctness & Security Hardening</option>
                  <option value="algorithmic-latency">Algorithmic Latency & Concurrency</option>
                  <option value="architectural-clarity">Architectural Modularity & Types</option>
                  <option value="edge-case-resilience">Edge-Case & Fault Resilience</option>
                </select>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="mcp-task-prompt" className="block text-xs font-semibold text-slate-800">
                  Caller AI Task / Problem Statement
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setTaskPrompt('');
                    setInitialDraft('');
                    setValidationError(null);
                  }}
                  className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear inputs
                </button>
              </div>
              <textarea
                id="mcp-task-prompt"
                rows={3}
                value={taskPrompt}
                onChange={(e) => {
                  setTaskPrompt(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Describe the engineering problem, invariant, or question sent from Codex to Claude..."
                className="w-full px-3 py-2 text-xs font-sans bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {(selectedTool === 'claude_self_improve' || selectedTool === 'claude_code_review') && (
              <div>
                <label htmlFor="mcp-initial-draft" className="block text-xs font-semibold text-slate-800 mb-1.5">
                  Initial AI Draft / Source Code to Improve
                </label>
                <textarea
                  id="mcp-initial-draft"
                  rows={6}
                  value={initialDraft}
                  onChange={(e) => setInitialDraft(e.target.value)}
                  placeholder="Paste the initial code draft produced by the host AI for Claude to critique and upgrade..."
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-900 text-slate-100 border border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            {validationError && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{validationError}</span>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              POST /api/mcp · JSON-RPC 2.0
            </div>
            <button
              type="submit"
              disabled={isRunning}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-md transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {isRunning ? 'Executing MCP Loop...' : 'Run MCP Tool'}
            </button>
          </div>
        </form>

        {/* Right Column: Multi-Round Self-Improvement Pipeline & Converged Artifact */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between space-y-5">
          {!result ? (
            <div className="h-full flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      AI-to-AI Recursive Self-Improvement Pipeline
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Ready to execute <code className="font-mono text-slate-800">{selectedTool}</code> via{' '}
                      <code className="font-mono text-slate-800">{selectedModel}</code>
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    Protocol: 2024-11-05
                  </span>
                </div>

                {/* Mechanism-to-Outcome Architecture Diagram */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="text-xs font-mono text-slate-500">01. Host Agent Call</div>
                    <div className="text-sm font-semibold text-slate-900 mt-1">
                      Codex CLI / Host AI
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Submits initial code draft or architectural decision over JSON-RPC 2.0 <code className="font-mono">tools/call</code>.
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="text-xs font-mono text-slate-500">02. Peer Critique Loop</div>
                    <div className="text-sm font-semibold text-slate-900 mt-1">
                      Claude Adversarial Audit
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Identifies injection vectors, race conditions, and complexity bottlenecks across {iterations} recursive passes.
                    </p>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
                    <div className="text-xs font-mono text-slate-500">03. Verified Convergence</div>
                    <div className="text-sm font-semibold text-slate-900 mt-1">
                      Scrubbed Synthesis
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Returns upgraded implementation with rubric score delta and zero credential leakage.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 bg-slate-50 border border-slate-200 rounded-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Click &ldquo;Run MCP Tool&rdquo; to execute the live JSON-RPC 2.0 loop
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Inspect every intermediate reasoning round (Baseline Draft, Claude Critique, Refined Synthesis, and Verification Gate).
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 hidden sm:block shrink-0" />
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Top Telemetry Summary */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                    <span>Tool: {result.toolName}</span>
                    <span aria-hidden="true">·</span>
                    <span>Model: {result.model}</span>
                    <span aria-hidden="true">·</span>
                    <span>Latency: {result.latencyMs} ms</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 mt-1">
                    Recursive Convergence Complete (+{result.improvementDelta} Rubric Points)
                  </h3>
                </div>

                <div className="flex items-center gap-6 font-mono tabular-nums">
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Baseline Rubric</div>
                    <div className="text-sm font-semibold text-slate-700">{result.initialScore}/100</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Converged Rubric</div>
                    <div className="text-sm font-semibold text-emerald-700">
                      {result.finalScore}/100 (+{result.improvementDelta})
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Step Selector Tabs */}
              <div>
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  Self-Improvement Execution Stages (Select stage to inspect):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {result.steps.map((step, idx) => {
                    const isSelected = activeStepIndex === idx;
                    return (
                      <button
                        key={`${step.phase}-${idx}`}
                        type="button"
                        onClick={() => setActiveStepIndex(idx)}
                        className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <div className="text-xs font-mono text-slate-500 tabular-nums">
                          Stage 0{idx + 1} · {step.rubricScore}/100
                        </div>
                        <div className="text-xs font-semibold text-slate-900 mt-0.5 truncate">
                          {step.phase}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Stage Detail Box */}
              {result.steps[activeStepIndex] && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="font-semibold text-slate-900">
                      {result.steps[activeStepIndex].phase} — {result.steps[activeStepIndex].actor}
                    </span>
                    <span className="font-mono tabular-nums">
                      Defects Resolved: {result.steps[activeStepIndex].defectsResolved}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{result.steps[activeStepIndex].summary}</p>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto leading-relaxed max-h-44">
                    <code>{result.steps[activeStepIndex].content}</code>
                  </pre>
                </div>
              )}

              {/* Final Upgraded Output Artifact */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Final Converged MCP Response Payload (<code className="font-mono">result.content[0].text</code>)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyArtifact}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedArtifact ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied Artifact
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Output
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-4 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto leading-relaxed max-h-60">
                  <code>{result.finalArtifact}</code>
                </pre>
              </div>

              {/* Verified Security Safeguards Footer */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>{result.securityChecklist.join(' · ')}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
