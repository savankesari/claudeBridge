#!/usr/bin/env npx tsx
/**
 * claude-bridge-mcp — Standalone Multi-User CLI & MCP Server for ChatGPT, Claude, and Codex CLI
 *
 * Every user provides their own Claude API key when adding the MCP:
 *   1. CLI Flag (when adding to Claude / ChatGPT Desktop / Codex CLI):
 *      npx -y tsx bin/claude-bridge-mcp.ts --api-key <YOUR_CLAUDE_API_KEY>
 *   2. Remote MCP Connector Header (when adding /mcp or /sse in ChatGPT / Claude Connectors):
 *      Authorization: Bearer <YOUR_CLAUDE_API_KEY>   (or x-api-key header)
 *   3. In-Chat MCP Tool (after connecting with zero flags):
 *      Call `set_claude_api_key` or pass `apiKey` in any tool call.
 */

import readline from 'node:readline';
import http from 'node:http';
import crypto from 'node:crypto';

const cliArgs = process.argv.slice(2);

function getCliArgValue(flags: string[]): string {
  for (let i = 0; i < cliArgs.length; i++) {
    const arg = cliArgs[i];
    if (flags.includes(arg) && cliArgs[i + 1]) {
      return cliArgs[i + 1].trim();
    }
    for (const flag of flags) {
      if (arg.startsWith(`${flag}=`)) {
        return arg.slice(flag.length + 1).trim();
      }
    }
  }
  return '';
}

// Per-session / CLI user API key (each user passes their own key via --api-key, HTTP Bearer header, or set_claude_api_key tool)
let stdioSessionApiKey = getCliArgValue(['--api-key', '--key', '-k']) || process.env.ANTHROPIC_API_KEY || '';
const DEFAULT_MODEL = getCliArgValue(['--model', '-m']) || process.env.CLAUDE_DEFAULT_MODEL || 'claude-sonnet-4-5';
const MAX_ITERATIONS = Math.min(3, Math.max(1, Number(getCliArgValue(['--iterations']) || process.env.SELF_IMPROVE_MAX_ITERATIONS || '2')));

const SUPPORTED_MODELS = [
  'claude-sonnet-4-5',
  'claude-opus-4-1',
  'claude-3-7-sonnet-latest',
  'claude-3-5-haiku-latest',
] as const;

export function redactSecrets(input: string): string {
  if (!input) return '';
  return input
    .replace(/sk-ant-[a-zA-Z0-9_-]{8,}/g, 'sk-ant-[REDACTED]')
    .replace(/sk-[a-zA-Z0-9_-]{12,}/g, 'sk-[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]');
}

const TOOLS = [
  {
    name: 'set_claude_api_key',
    description:
      'Set or update your personal Anthropic Claude API key for the current MCP session so you can use Claude models inside ChatGPT, Claude, or Codex.',
    inputSchema: {
      type: 'object',
      properties: {
        apiKey: {
          type: 'string',
          description: 'Your personal Anthropic API key.',
        },
      },
      required: ['apiKey'],
    },
  },
  {
    name: 'claude_ask',
    description:
      'Call an Anthropic Claude model directly from inside ChatGPT, Claude, or Codex using your own API key.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'The prompt, question, or context sent from the host AI to Claude.',
        },
        model: {
          type: 'string',
          description: 'Claude model ID to invoke.',
          enum: SUPPORTED_MODELS,
        },
        systemPrompt: {
          type: 'string',
          description: 'Optional system instructions for Claude.',
        },
        apiKey: {
          type: 'string',
          description: 'Optional per-call Anthropic API key if not already provided via --api-key or Connector Bearer auth.',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'claude_self_improve',
    description:
      'AI-to-AI recursive self-improvement loop: ChatGPT/Codex sends its draft or problem, Claude critiques flaws and security/logic gaps, and synthesizes a higher-quality verified solution.',
    inputSchema: {
      type: 'object',
      properties: {
        task: {
          type: 'string',
          description: 'The original user task or engineering problem.',
        },
        chatgptDraft: {
          type: 'string',
          description: 'Host AI initial answer/code to critique and improve with Claude.',
        },
        model: {
          type: 'string',
          description: 'Claude model used as peer critic and co-synthesizer.',
          enum: SUPPORTED_MODELS,
        },
        iterations: {
          type: 'number',
          description: 'Number of recursive critique-and-refine passes (1 to 3).',
          minimum: 1,
          maximum: 3,
        },
        apiKey: {
          type: 'string',
          description: 'Optional per-call Anthropic API key.',
        },
      },
      required: ['task'],
    },
  },
  {
    name: 'claude_code_review',
    description:
      'Send code from ChatGPT or Codex to Claude for a strict security, edge-case, and performance audit with patched code output.',
    inputSchema: {
      type: 'object',
      properties: {
        code: {
          type: 'string',
          description: 'Source code snippet or diff to audit.',
        },
        language: {
          type: 'string',
          description: 'Programming language (e.g. typescript, python, rust, go).',
        },
        model: {
          type: 'string',
          enum: SUPPORTED_MODELS,
        },
        apiKey: {
          type: 'string',
          description: 'Optional per-call Anthropic API key.',
        },
      },
      required: ['code'],
    },
  },
  {
    name: 'claude_consensus_debate',
    description:
      'Run an adversarial debate between ChatGPT/Codex assumptions and Claude Red-Team critique to reach a verified consensus architecture.',
    inputSchema: {
      type: 'object',
      properties: {
        proposition: {
          type: 'string',
          description: 'The technical decision, hypothesis, or design to stress-test.',
        },
        model: {
          type: 'string',
          enum: SUPPORTED_MODELS,
        },
        apiKey: {
          type: 'string',
          description: 'Optional per-call Anthropic API key.',
        },
      },
      required: ['proposition'],
    },
  },
];

const RESOURCES = [
  {
    uri: 'mcp://claude-bridge/models',
    name: 'Supported Claude Models',
    mimeType: 'application/json',
    description: 'Available Anthropic Claude models callable through claude-bridge-mcp.',
  },
];

const PROMPTS = [
  {
    name: 'chatgpt_claude_self_improve',
    description: 'Ask ChatGPT to draft a solution and refine it with Claude over 2 critique passes.',
    arguments: [
      { name: 'task', description: 'Problem statement or code task', required: true },
    ],
  },
];

async function callAnthropicApi(userKey: string, model: string, system: string, userMessage: string): Promise<string> {
  const activeKey = (userKey || '').trim();
  if (!activeKey || activeKey === 'MY_ANTHROPIC_API_KEY') {
    throw new Error(
      'No Claude API key provided for this user session. Pass your key when adding the MCP (--api-key YOUR_KEY or Bearer token in Connector settings), or call the `set_claude_api_key` MCP tool with your key.'
    );
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': activeKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system,
      messages: [{ role: 'user', content: userMessage }],
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Anthropic API HTTP ${response.status}: ${redactSecrets(errBody)}`);
  }

  const data = (await response.json()) as { content?: Array<{ type: string; text?: string }> };
  return redactSecrets(data.content?.find((c) => c.type === 'text')?.text || '');
}

async function handleJsonRpcMessage(
  req: {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, any>;
  },
  context: {
    getKey: () => string;
    setKey: (key: string) => void;
  }
): Promise<Record<string, any> | null> {
  const id = req.id ?? null;

  if (req.method === 'notifications/initialized') {
    return null;
  }

  if (req.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        serverInfo: {
          name: 'claude-bridge-mcp',
          version: '1.2.0',
        },
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
          prompts: { listChanged: false },
        },
      },
    };
  }

  if (req.method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (req.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: TOOLS },
    };
  }

  if (req.method === 'resources/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { resources: RESOURCES },
    };
  }

  if (req.method === 'resources/read') {
    const uri = String(req.params?.uri || '');
    if (uri === 'mcp://claude-bridge/models') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify({ models: SUPPORTED_MODELS, defaultModel: DEFAULT_MODEL }, null, 2),
            },
          ],
        },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32602, message: `Unknown resource URI: ${uri}` },
    };
  }

  if (req.method === 'prompts/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { prompts: PROMPTS },
    };
  }

  if (req.method === 'prompts/get') {
    const task = String(req.params?.arguments?.task || 'your task');
    return {
      jsonrpc: '2.0',
      id,
      result: {
        description: 'Run a 2-pass ChatGPT + Claude recursive self-improvement loop.',
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Draft a solution for "${task}", then call the claude_self_improve MCP tool for 2 passes so you and Claude critique and harden it together.`,
            },
          },
        ],
      },
    };
  }

  if (req.method === 'tools/call') {
    const name = String(req.params?.name || '');
    const args = (req.params?.arguments || {}) as Record<string, any>;
    const model = String(args.model || DEFAULT_MODEL);
    const effectiveKey = String(args.apiKey || context.getKey() || '').trim();

    try {
      if (name === 'set_claude_api_key') {
        const supplied = String(args.apiKey || '').trim();
        if (!supplied || supplied.length < 8) {
          throw new Error('Please provide a valid Anthropic API key to bind to your session.');
        }
        context.setKey(supplied);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: 'Your personal Claude API key is now active for this MCP session. You can now call claude_ask, claude_self_improve, claude_code_review, and claude_consensus_debate.',
              },
            ],
          },
        };
      }

      if (name === 'claude_ask' || name === 'claude_query') {
        const prompt = String(args.prompt || '');
        const system = String(
          args.systemPrompt ||
            'You are Claude, collaborating directly with the host AI (ChatGPT / Codex / Claude) over the Model Context Protocol. Provide clear, high-precision technical answers.'
        );
        const text = await callAnthropicApi(effectiveKey, model, system, prompt);
        return {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text }] },
        };
      }

      if (name === 'claude_self_improve') {
        const task = String(args.task || '');
        let currentArtifact = String(args.chatgptDraft || args.initialDraft || task);
        const rounds = Math.min(3, Math.max(1, Number(args.iterations || MAX_ITERATIONS)));
        const traceLog: string[] = [];

        for (let r = 1; r <= rounds; r++) {
          const critiqueAndUpgrade = await callAnthropicApi(
            effectiveKey,
            model,
            'You are Claude operating as a recursive AI-to-AI self-improvement engine paired with ChatGPT/Codex. In each pass: (1) list concrete logic, security, or edge-case flaws in the current draft, and (2) produce a strictly upgraded implementation.',
            `Original Task:\n${task}\n\nCurrent Draft (Pass ${r}/${rounds}):\n${currentArtifact}`
          );
          currentArtifact = critiqueAndUpgrade;
          traceLog.push(`### Pass ${r} (${model})\n${critiqueAndUpgrade}`);
        }

        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: traceLog.join('\n\n---\n\n'),
              },
            ],
          },
        };
      }

      if (name === 'claude_code_review') {
        const code = String(args.code || '');
        const lang = String(args.language || 'typescript');
        const review = await callAnthropicApi(
          effectiveKey,
          model,
          'You are Claude performing a peer security, concurrency, and correctness code audit for ChatGPT/Codex. Return severity-ranked findings followed by the complete patched code.',
          `Language: ${lang}\n\nCode to Audit:\n\`\`\`${lang}\n${code}\n\`\`\``
        );
        return {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: review }] },
        };
      }

      if (name === 'claude_consensus_debate') {
        const proposition = String(args.proposition || '');
        const debate = await callAnthropicApi(
          effectiveKey,
          model,
          'You are Claude running an adversarial architectural stress-test with ChatGPT/Codex. Present: (1) Strongest Thesis, (2) Red-Team Counter-Critique, and (3) Verified Consensus Decision.',
          `Proposition:\n${proposition}`
        );
        return {
          jsonrpc: '2.0',
          id,
          result: { content: [{ type: 'text', text: debate }] },
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown tool: ${name}` },
      };
    } catch (err: any) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: redactSecrets(err?.message || 'Tool execution error') }],
        },
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${String(req.method)}` },
  };
}

function extractUserKeyFromHttpRequest(req: http.IncomingMessage, url: URL): string {
  const xApiKey = String(req.headers['x-api-key'] || req.headers['x-anthropic-api-key'] || '').trim();
  if (xApiKey) return xApiKey;
  const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (auth) return auth;
  const queryKey = (url.searchParams.get('apiKey') || url.searchParams.get('api_key') || '').trim();
  if (queryKey) return queryKey;
  return '';
}

if (cliArgs.includes('--http')) {
  const portIndex = cliArgs.indexOf('--port');
  const port = portIndex !== -1 && cliArgs[portIndex + 1] ? Number(cliArgs[portIndex + 1]) : Number(process.env.PORT || 3333);

  // Per-session isolated key map so multiple ChatGPT/Claude users never share keys
  const sseClients = new Map<string, { res: http.ServerResponse; userApiKey: string }>();
  const httpSessionKeys = new Map<string, string>();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    // CORS headers for MCP Inspectors and remote connectors
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key, x-anthropic-api-key, Mcp-Session-Id');
    res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', service: 'claude-bridge-mcp', version: '1.2.0' }));
      return;
    }

    const reqUserKey = extractUserKeyFromHttpRequest(req, url);

    if (req.method === 'GET' && url.pathname === '/sse') {
      const sessionId = crypto.randomUUID();
      res.writeHead(200, {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
        connection: 'keep-alive',
      });
      sseClients.set(sessionId, { res, userApiKey: reqUserKey });
      res.write(`event: endpoint\ndata: /messages?sessionId=${sessionId}\n\n`);
      req.on('close', () => {
        sseClients.delete(sessionId);
      });
      return;
    }

    if (req.method === 'DELETE' && url.pathname === '/mcp') {
      const mcpSessionId = String(req.headers['mcp-session-id'] || '').trim();
      if (mcpSessionId) {
        httpSessionKeys.delete(mcpSessionId);
      }
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'POST' && (url.pathname === '/messages' || url.pathname === '/mcp')) {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', async () => {
        try {
          const parsed = JSON.parse(body);
          const sseSessionId = url.searchParams.get('sessionId') || '';
          const sseEntry = sseClients.get(sseSessionId);

          let mcpSessionId = String(req.headers['mcp-session-id'] || '').trim();
          if (!mcpSessionId && url.pathname === '/mcp') {
            mcpSessionId = crypto.randomUUID();
          }
          if (mcpSessionId) {
            res.setHeader('Mcp-Session-Id', mcpSessionId);
          }

          const response = await handleJsonRpcMessage(parsed, {
            getKey: () =>
              reqUserKey ||
              sseEntry?.userApiKey ||
              (mcpSessionId ? httpSessionKeys.get(mcpSessionId) || '' : '') ||
              stdioSessionApiKey,
            setKey: (key: string) => {
              if (sseEntry) sseEntry.userApiKey = key;
              if (mcpSessionId) httpSessionKeys.set(mcpSessionId, key);
            },
          });

          if (sseEntry && response) {
            sseEntry.res.write(`event: message\ndata: ${JSON.stringify(response)}\n\n`);
          }
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify(response ?? { ok: true }));
        } catch {
          res.writeHead(400, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }));
        }
      });
      return;
    }

    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify({
        name: 'claude-bridge-mcp',
        version: '1.2.0',
        status: 'ready',
        authMode: 'per-user-api-key (Bearer header, --api-key flag, or set_claude_api_key tool)',
        endpoints: { streamableHttp: '/mcp', sse: '/sse', messages: '/messages', health: '/health' },
      })
    );
  });

  server.listen(port, '0.0.0.0', () => {
    console.error(`claude-bridge-mcp HTTP/SSE server listening on http://localhost:${port}`);
  });
} else {
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on('line', async (line) => {
    if (!line.trim()) return;
    try {
      const parsed = JSON.parse(line);
      const response = await handleJsonRpcMessage(parsed, {
        getKey: () => stdioSessionApiKey,
        setKey: (key: string) => {
          stdioSessionApiKey = key;
        },
      });
      if (response) {
        process.stdout.write(JSON.stringify(response) + '\n');
      }
    } catch {
      process.stdout.write(
        JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n'
      );
    }
  });
}
