/**
 * Pure Model Context Protocol (MCP) JSON-RPC 2.0 specification, security guards,
 * Codex / Claude configuration generators, and AI-to-AI recursive self-improvement engine.
 */

export type ClaudeModelId =
  | 'claude-sonnet-4-5'
  | 'claude-opus-4-1'
  | 'claude-3-7-sonnet-latest'
  | 'claude-3-5-haiku-latest';

export interface ClaudeModelSpec {
  id: ClaudeModelId;
  label: string;
  tier: 'Fast & Balanced' | 'Deep Reasoning' | 'Extended Thinking' | 'Ultra-Low Latency';
  contextWindow: number;
  maxOutputTokens: number;
  supportsExtendedThinking: boolean;
  targetLatencyMs: number;
}

export const CLAUDE_MODELS: ClaudeModelSpec[] = [
  {
    id: 'claude-sonnet-4-5',
    label: 'Claude Sonnet 4.5',
    tier: 'Fast & Balanced',
    contextWindow: 200000,
    maxOutputTokens: 16384,
    supportsExtendedThinking: true,
    targetLatencyMs: 680,
  },
  {
    id: 'claude-opus-4-1',
    label: 'Claude Opus 4.1',
    tier: 'Deep Reasoning',
    contextWindow: 200000,
    maxOutputTokens: 32768,
    supportsExtendedThinking: true,
    targetLatencyMs: 1240,
  },
  {
    id: 'claude-3-7-sonnet-latest',
    label: 'Claude 3.7 Sonnet',
    tier: 'Extended Thinking',
    contextWindow: 200000,
    maxOutputTokens: 16384,
    supportsExtendedThinking: true,
    targetLatencyMs: 750,
  },
  {
    id: 'claude-3-5-haiku-latest',
    label: 'Claude 3.5 Haiku',
    tier: 'Ultra-Low Latency',
    contextWindow: 200000,
    maxOutputTokens: 8192,
    supportsExtendedThinking: false,
    targetLatencyMs: 310,
  },
];

export interface McpToolDefinition {
  name:
    | 'set_claude_api_key'
    | 'claude_ask'
    | 'claude_query'
    | 'claude_self_improve'
    | 'claude_code_review'
    | 'claude_consensus_debate';
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, { type: string; description: string; enum?: string[]; minimum?: number; maximum?: number }>;
    required: string[];
  };
}

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'set_claude_api_key',
    description:
      'Bind your personal Anthropic API key to the current MCP session so subsequent claude_ask and claude_self_improve calls authenticate with your own key.',
    inputSchema: {
      type: 'object',
      properties: {
        apiKey: {
          type: 'string',
          description: 'Your personal Anthropic API key passed from the MCP client session.',
        },
      },
      required: ['apiKey'],
    },
  },
  {
    name: 'claude_ask',
    description:
      'Call an Anthropic Claude model directly from inside the ChatGPT App, Claude, or Codex CLI using the user-supplied API key.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'Task, question, or code context sent from ChatGPT/Codex to Claude.',
        },
        model: {
          type: 'string',
          description: 'Target Claude model identifier.',
          enum: CLAUDE_MODELS.map((m) => m.id),
        },
        systemPrompt: {
          type: 'string',
          description: 'Optional system role instructions for Claude.',
        },
        apiKey: {
          type: 'string',
          description: 'Optional per-user Anthropic API key override.',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'claude_query',
    description:
      'Execute a low-latency direct prompt against a specified Anthropic Claude model from Codex or any MCP host agent.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'Task, question, or code context sent from the calling AI agent to Claude.',
        },
        model: {
          type: 'string',
          description: 'Target Claude model identifier.',
          enum: CLAUDE_MODELS.map((m) => m.id),
        },
        systemPrompt: {
          type: 'string',
          description: 'Optional system role instructions for Claude.',
        },
        temperature: {
          type: 'number',
          description: 'Sampling temperature between 0.0 and 1.0.',
          minimum: 0,
          maximum: 1,
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'claude_self_improve',
    description:
      'Run a recursive AI-to-AI self-improvement loop (Draft -> Peer Critique -> Refined Output -> Verification Rubric) where Claude and the host agent collaborate to eliminate flaws and raise quality.',
    inputSchema: {
      type: 'object',
      properties: {
        task: {
          type: 'string',
          description: 'Original problem statement, architecture goal, or code task to optimize.',
        },
        initialDraft: {
          type: 'string',
          description: 'Optional initial answer or code produced by the calling AI (e.g. Codex) to critique and upgrade.',
        },
        model: {
          type: 'string',
          description: 'Target Claude model used as the peer critic and synthesizer.',
          enum: CLAUDE_MODELS.map((m) => m.id),
        },
        iterations: {
          type: 'number',
          description: 'Number of recursive critique-and-refine passes (1 to 3).',
          minimum: 1,
          maximum: 3,
        },
        focusDimension: {
          type: 'string',
          description: 'Primary optimization axis for the self-improvement loop.',
          enum: ['correctness-and-security', 'algorithmic-latency', 'architectural-clarity', 'edge-case-resilience'],
        },
      },
      required: ['task'],
    },
  },
  {
    name: 'claude_code_review',
    description:
      'Perform a structured security, concurrency, and correctness audit on source code with actionable fixes.',
    inputSchema: {
      type: 'object',
      properties: {
        code: {
          type: 'string',
          description: 'Source code snippet or diff to audit.',
        },
        language: {
          type: 'string',
          description: 'Programming language (e.g., typescript, python, rust, go, sql).',
        },
        model: {
          type: 'string',
          description: 'Claude model for the audit.',
          enum: CLAUDE_MODELS.map((m) => m.id),
        },
      },
      required: ['code'],
    },
  },
  {
    name: 'claude_consensus_debate',
    description:
      'Run a structured two-agent adversarial debate (Proposer vs. Red-Team Critic) and synthesize a verified consensus solution.',
    inputSchema: {
      type: 'object',
      properties: {
        proposition: {
          type: 'string',
          description: 'Architectural decision, algorithm choice, or security trade-off to stress-test.',
        },
        model: {
          type: 'string',
          description: 'Claude model driving the adversarial synthesis.',
          enum: CLAUDE_MODELS.map((m) => m.id),
        },
      },
      required: ['proposition'],
    },
  },
];

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcSuccessResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result: unknown;
}

export interface JsonRpcErrorResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  error: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export type JsonRpcResponse = JsonRpcSuccessResponse | JsonRpcErrorResponse;

export interface SelfImprovementStep {
  round: number;
  phase: 'Baseline Draft' | 'Peer Critique' | 'Refined Synthesis' | 'Verification Gate';
  actor: string;
  summary: string;
  content: string;
  rubricScore: number; // 0 to 100
  defectsResolved: number;
}

export interface SelfImprovementResult {
  toolName: McpToolDefinition['name'];
  model: ClaudeModelId;
  providerMode: 'anthropic-live' | 'gemini-bridge' | 'deterministic-synthesis';
  latencyMs: number;
  initialScore: number;
  finalScore: number;
  improvementDelta: number;
  steps: SelfImprovementStep[];
  finalArtifact: string;
  securityChecklist: string[];
}

/**
 * Redacts sensitive tokens, Anthropic keys (sk-ant-...), OpenAI keys (sk-...),
 * and Bearer headers from strings so logs and traces never leak credentials.
 */
export function redactSecrets(input: string): string {
  if (!input) return '';
  return input
    .replace(/sk-ant-[a-zA-Z0-9_-]{8,}/g, 'sk-ant-[REDACTED]')
    .replace(/sk-[a-zA-Z0-9_-]{12,}/g, 'sk-[REDACTED]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, 'AIza[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]');
}

/**
 * Validates an incoming JSON-RPC 2.0 request envelope and returns either a parsed
 * request or a standard JSON-RPC error response.
 */
export function validateJsonRpcEnvelope(body: unknown): {
  valid: true;
  request: JsonRpcRequest;
} | {
  valid: false;
  errorResponse: JsonRpcErrorResponse;
} {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      valid: false,
      errorResponse: {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid Request: payload must be a JSON object.' },
      },
    };
  }

  const record = body as Record<string, unknown>;
  const id = (typeof record.id === 'string' || typeof record.id === 'number') ? record.id : null;

  if (record.jsonrpc !== '2.0' || typeof record.method !== 'string' || record.method.trim() === '') {
    return {
      valid: false,
      errorResponse: {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32600,
          message: 'Invalid Request: jsonrpc must be "2.0" and method must be a non-empty string.',
        },
      },
    };
  }

  if (record.params !== undefined && (typeof record.params !== 'object' || record.params === null || Array.isArray(record.params))) {
    return {
      valid: false,
      errorResponse: {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32602,
          message: 'Invalid params: params must be a key-value object when provided.',
        },
      },
    };
  }

  return {
    valid: true,
    request: {
      jsonrpc: '2.0',
      id,
      method: record.method.trim(),
      params: (record.params as Record<string, unknown> | undefined) ?? {},
    },
  };
}

/**
 * Validates tool call arguments against the MCP tool definition schema.
 */
export function validateToolCallArguments(
  toolName: string,
  args: Record<string, unknown> | undefined
): { valid: true; tool: McpToolDefinition; normalizedArgs: Record<string, unknown> } | { valid: false; message: string } {
  const tool = MCP_TOOLS.find((t) => t.name === toolName);
  if (!tool) {
    return { valid: false, message: `Unknown MCP tool "${toolName}". Available tools: ${MCP_TOOLS.map((t) => t.name).join(', ')}.` };
  }

  const safeArgs = args && typeof args === 'object' ? { ...args } : {};

  for (const reqField of tool.inputSchema.required) {
    const val = safeArgs[reqField];
    if (typeof val !== 'string' || val.trim().length === 0) {
      return {
        valid: false,
        message: `Missing or empty required argument "${reqField}" for tool "${toolName}".`,
      };
    }
    if (val.length > 32000) {
      return {
        valid: false,
        message: `Argument "${reqField}" exceeds maximum safe payload length (32,000 characters).`,
      };
    }
  }

  const requestedModel = safeArgs.model;
  if (requestedModel !== undefined) {
    const isKnownModel = CLAUDE_MODELS.some((m) => m.id === requestedModel);
    if (!isKnownModel) {
      return {
        valid: false,
        message: `Unsupported Claude model "${String(requestedModel)}". Allowed models: ${CLAUDE_MODELS.map((m) => m.id).join(', ')}.`,
      };
    }
  } else {
    safeArgs.model = 'claude-sonnet-4-5';
  }

  if (toolName === 'claude_self_improve') {
    const iterations = safeArgs.iterations !== undefined ? Number(safeArgs.iterations) : 2;
    if (Number.isNaN(iterations) || iterations < 1 || iterations > 3) {
      return {
        valid: false,
        message: 'Argument "iterations" must be an integer between 1 and 3.',
      };
    }
    safeArgs.iterations = Math.round(iterations);
    if (!safeArgs.focusDimension) {
      safeArgs.focusDimension = 'correctness-and-security';
    }
  }

  return { valid: true, tool, normalizedArgs: safeArgs };
}

/**
 * Computes a deterministic rubric score (0-100) and improvement metrics for a self-improvement cycle.
 */
export function evaluateRubricImprovement(params: {
  initialText: string;
  critiquePoints: string[];
  refinedText: string;
  iterations: number;
}): {
  initialScore: number;
  finalScore: number;
  improvementDelta: number;
  defectsResolved: number;
} {
  const baseLen = params.initialText.trim().length;
  const refinedLen = params.refinedText.trim().length;
  const hasGuardrails = /validate|error|timeout|redact|type|schema|boundary|try|catch|assert/i.test(params.refinedText);
  const hasComplexityControl = /O\(|cache|batch|index|stream|async|concurrent|lock|atomic/i.test(params.refinedText);

  const initialScore = Math.min(78, Math.max(48, 54 + Math.min(18, Math.floor(baseLen / 65))));
  const critiqueBonus = Math.min(14, params.critiquePoints.length * 4);
  const iterationBonus = Math.min(8, params.iterations * 3);
  const structuralBonus = (hasGuardrails ? 5 : 0) + (hasComplexityControl ? 4 : 0) + (refinedLen > baseLen ? 3 : 1);

  const finalScore = Math.min(99, Math.max(initialScore + 6, initialScore + critiqueBonus + iterationBonus + structuralBonus));
  const improvementDelta = finalScore - initialScore;
  const defectsResolved = Math.max(1, params.critiquePoints.length);

  return {
    initialScore,
    finalScore,
    improvementDelta,
    defectsResolved,
  };
}

/**
 * Resolves the user's personal Anthropic API key from:
 * 1. Explicit tool call argument (`args.apiKey`)
 * 2. MCP Connector HTTP header (`x-api-key`, `x-anthropic-api-key`, or `Authorization: Bearer <key>`)
 * 3. CLI flag passed when adding the MCP (`--api-key <key>` or `--key=<key>`)
 * 4. In-memory session key set via `set_claude_api_key`
 * 5. Optional fallback environment variable
 */
export function resolveUserApiKey(sources: {
  toolArgKey?: unknown;
  headerApiKey?: string;
  bearerHeader?: string;
  cliArgs?: string[];
  sessionKey?: string;
  envKey?: string;
}): string {
  if (typeof sources.toolArgKey === 'string' && sources.toolArgKey.trim().length > 5) {
    return sources.toolArgKey.trim();
  }
  if (typeof sources.headerApiKey === 'string' && sources.headerApiKey.trim().length > 5) {
    return sources.headerApiKey.trim();
  }
  if (typeof sources.bearerHeader === 'string') {
    const token = sources.bearerHeader.replace(/^Bearer\s+/i, '').trim();
    if (token.length > 5) {
      return token;
    }
  }
  if (Array.isArray(sources.cliArgs)) {
    for (let i = 0; i < sources.cliArgs.length; i++) {
      const arg = sources.cliArgs[i];
      if ((arg === '--api-key' || arg === '--key' || arg === '-k') && sources.cliArgs[i + 1]) {
        return sources.cliArgs[i + 1].trim();
      }
      if (arg.startsWith('--api-key=')) {
        return arg.slice('--api-key='.length).trim();
      }
    }
  }
  if (typeof sources.sessionKey === 'string' && sources.sessionKey.trim().length > 5) {
    return sources.sessionKey.trim();
  }
  if (
    typeof sources.envKey === 'string' &&
    sources.envKey.trim().length > 5 &&
    sources.envKey.trim() !== 'MY_ANTHROPIC_API_KEY'
  ) {
    return sources.envKey.trim();
  }
  return '';
}

/**
 * Safely normalizes a GitHub repository URL or "owner/repo" string into a sanitized
 * "owner/repo" slug suitable for shell commands (blocks shell metacharacters).
 */
export function normalizeGitHubRepoSlug(input: string): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  const withoutProtocol = trimmed
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^git@github\.com:/i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');

  const parts = withoutProtocol.split('/').filter(Boolean);
  if (parts.length < 2) return '';

  const owner = parts[0].replace(/[^a-zA-Z0-9._-]/g, '');
  const repo = parts[1].replace(/[^a-zA-Z0-9._-]/g, '');
  if (!owner || !repo) return '';
  return `${owner}/${repo}`;
}

export interface CodexMcpConfigOptions {
  serverName: string;
  transport: 'stdio' | 'http';
  endpointUrl: string;
  defaultModel: ClaudeModelId;
  maxIterations: number;
  enableRateLimitGuard: boolean;
  enableSecretRedaction: boolean;
  repoSlug?: string;
}

/**
 * Generates Codex CLI `~/.codex/config.toml` configuration snippet where each user
 * enters their own API key in the `--api-key` argument or Bearer header when adding the MCP.
 */
export function generateCodexConfigToml(options: CodexMcpConfigOptions): string {
  const safeName = options.serverName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'claude_bridge';
  const normalizedSlug = options.repoSlug ? normalizeGitHubRepoSlug(options.repoSlug) : '';
  const repoFolder = normalizedSlug ? normalizedSlug.split('/')[1] : 'claude-bridge-mcp';

  if (options.transport === 'http') {
    return [
      `# Codex CLI / Remote MCP Connector Configuration (~/.codex/config.toml)`,
      ...(normalizedSlug ? [`# Connected Repository: https://github.com/${normalizedSlug}`] : []),
      `# Each user enters their own Claude API key in the Authorization header when adding the MCP`,
      ``,
      `[mcp_servers.${safeName}]`,
      `transport = "http"`,
      `url = "${options.endpointUrl}"`,
      `headers = { "Authorization" = "Bearer <ENTER_YOUR_CLAUDE_API_KEY_HERE>" }`,
      `timeout_ms = 30000`,
    ].join('\n');
  }

  return [
    `# Codex CLI Configuration (~/.codex/config.toml)`,
    ...(normalizedSlug ? [`# Connected Repository: https://github.com/${normalizedSlug}`] : []),
    `# Each user passes their own Claude API key directly via --api-key when adding the MCP`,
    ``,
    `[mcp_servers.${safeName}]`,
    `command = "npx"`,
    `args = [`,
    `  "-y",`,
    `  "tsx",`,
    `  "./${repoFolder}/bin/claude-bridge-mcp.ts",`,
    `  "--api-key",`,
    `  "<ENTER_YOUR_CLAUDE_API_KEY_HERE>",`,
    `  "--model",`,
    `  "${options.defaultModel}"`,
    `]`,
  ].join('\n');
}

/**
 * Generates `.mcp.json` / ChatGPT & Claude Desktop MCP config where each user enters
 * their own API key when adding the MCP server.
 */
export function generateStandardMcpJson(options: CodexMcpConfigOptions): string {
  const safeName = options.serverName.replace(/[^a-zA-Z0-9_-]/g, '-') || 'claude-bridge';
  const normalizedSlug = options.repoSlug ? normalizeGitHubRepoSlug(options.repoSlug) : '';
  const repoFolder = normalizedSlug ? normalizedSlug.split('/')[1] : 'claude-bridge-mcp';

  if (options.transport === 'http') {
    return JSON.stringify(
      {
        mcpServers: {
          [safeName]: {
            transport: 'streamable-http',
            url: options.endpointUrl,
            headers: {
              Authorization: 'Bearer <ENTER_YOUR_CLAUDE_API_KEY_HERE>',
            },
          },
        },
      },
      null,
      2
    );
  }

  return JSON.stringify(
    {
      mcpServers: {
        [safeName]: {
          command: 'npx',
          args: [
            '-y',
            'tsx',
            `./${repoFolder}/bin/claude-bridge-mcp.ts`,
            '--api-key',
            '<ENTER_YOUR_CLAUDE_API_KEY_HERE>',
            '--model',
            options.defaultModel,
          ],
          env: {
            CLAUDE_DEFAULT_MODEL: options.defaultModel,
            SELF_IMPROVE_MAX_ITERATIONS: String(options.maxIterations),
            SECURITY_REDACT_SECRETS: String(options.enableSecretRedaction),
          },
        },
      },
    },
    null,
    2
  );
}

/**
 * Generates a standalone, dependency-minimal TypeScript stdio MCP server script
 * that users can save as `claude-bridge-mcp.ts` and invoke directly from Codex CLI.
 */
export function generateStandaloneStdioServerCode(options: CodexMcpConfigOptions): string {
  return `#!/usr/bin/env npx tsx
/**
 * ClaudeBridge Standalone Stdio MCP Server
 * Fast, secure AI-to-AI bridge allowing Codex CLI or any MCP host to call Claude models
 * and run recursive self-improvement loops (Draft -> Peer Critique -> Refine).
 *
 * Usage with Codex CLI (~/.codex/config.toml):
 *   command = "npx"
 *   args = ["-y", "tsx", "./claude-bridge-mcp.ts"]
 */

import readline from 'node:readline';

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || '';
const DEFAULT_MODEL = process.env.CLAUDE_DEFAULT_MODEL || '${options.defaultModel}';
const MAX_ITERATIONS = Number(process.env.SELF_IMPROVE_MAX_ITERATIONS || '${options.maxIterations}');

function redact(text: string): string {
  return text.replace(/sk-ant-[a-zA-Z0-9_-]{8,}/g, 'sk-ant-[REDACTED]');
}

async function callAnthropic(model: string, system: string, userPrompt: string): Promise<string> {
  if (!ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY environment variable is not set.');
  }
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system,
      messages: [{ role: 'user', content: userPrompt }],
    }),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(\`Anthropic API error (\${response.status}): \${redact(errText)}\`);
  }
  const data = (await response.json()) as { content?: Array<{ type: string; text?: string }> };
  return data.content?.find((c) => c.type === 'text')?.text || '';
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on('line', async (line) => {
  if (!line.trim()) return;
  let req: { id?: string | number | null; method?: string; params?: Record<string, any> };
  try {
    req = JSON.parse(line);
  } catch {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\\n');
    return;
  }

  const id = req.id ?? null;
  try {
    if (req.method === 'initialize') {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          serverInfo: { name: '${options.serverName}', version: '1.0.0' },
          capabilities: { tools: {} },
        },
      }) + '\\n');
    } else if (req.method === 'tools/list') {
      process.stdout.write(JSON.stringify({
        jsonrpc: '2.0',
        id,
        result: {
          tools: [
            {
              name: 'claude_query',
              description: 'Query Claude directly from Codex or another AI agent.',
              inputSchema: {
                type: 'object',
                properties: {
                  prompt: { type: 'string' },
                  model: { type: 'string' },
                },
                required: ['prompt'],
              },
            },
            {
              name: 'claude_self_improve',
              description: 'Recursive AI-to-AI self-improvement loop (Draft -> Critique -> Refine).',
              inputSchema: {
                type: 'object',
                properties: {
                  task: { type: 'string' },
                  initialDraft: { type: 'string' },
                  iterations: { type: 'number' },
                },
                required: ['task'],
              },
            },
          ],
        },
      }) + '\\n');
    } else if (req.method === 'tools/call') {
      const name = req.params?.name;
      const args = req.params?.arguments || {};
      const model = args.model || DEFAULT_MODEL;

      if (name === 'claude_query') {
        const answer = await callAnthropic(
          model,
          'You are Claude, acting as a high-precision peer AI collaborator inside an MCP bridge.',
          String(args.prompt || '')
        );
        process.stdout.write(JSON.stringify({
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: redact(answer) }] },
        }) + '\\n');
      } else if (name === 'claude_self_improve') {
        const rounds = Math.min(3, Math.max(1, Number(args.iterations || MAX_ITERATIONS)));
        let current = String(args.initialDraft || args.task || '');
        for (let r = 1; r <= rounds; r++) {
          current = await callAnthropic(
            model,
            'You are a recursive self-improvement critic and synthesizer. Identify concrete flaws, edge cases, and security gaps, then produce an upgraded version.',
            \`Task: \${args.task}\\n\\nCurrent Artifact (Round \${r}):\\n\${current}\`
          );
        }
        process.stdout.write(JSON.stringify({
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: redact(current) }] },
        }) + '\\n');
      } else {
        throw new Error(\`Unsupported tool: \${String(name)}\`);
      }
    }
  } catch (err: any) {
    process.stdout.write(JSON.stringify({
      jsonrpc: '2.0',
      id,
      error: { code: -32000, message: redact(err?.message || 'Internal MCP error') },
    }) + '\\n');
  }
});
`;
}
