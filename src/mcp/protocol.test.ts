import test from 'node:test';
import assert from 'node:assert/strict';
import {
  redactSecrets,
  validateJsonRpcEnvelope,
  validateToolCallArguments,
  evaluateRubricImprovement,
  generateCodexConfigToml,
  generateStandardMcpJson,
  resolveUserApiKey,
  normalizeGitHubRepoSlug,
} from './protocol';

test('redactSecrets scrubs Anthropic, OpenAI, Google keys and Bearer tokens', () => {
  const raw =
    'Using key sk-ant-api03-abcdef1234567890 and Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 with AIzaSyDa12345678901234567890';
  const scrubbed = redactSecrets(raw);
  assert.equal(scrubbed.includes('sk-ant-api03'), false);
  assert.equal(scrubbed.includes('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'), false);
  assert.equal(scrubbed.includes('AIzaSyDa12345678901234567890'), false);
  assert.equal(scrubbed.includes('sk-ant-[REDACTED]'), true);
  assert.equal(scrubbed.includes('Bearer [REDACTED]'), true);
});

test('validateJsonRpcEnvelope enforces JSON-RPC 2.0 contract', () => {
  const validRes = validateJsonRpcEnvelope({
    jsonrpc: '2.0',
    id: 42,
    method: 'tools/list',
    params: {},
  });
  assert.equal(validRes.valid, true);
  if (validRes.valid) {
    assert.equal(validRes.request.id, 42);
    assert.equal(validRes.request.method, 'tools/list');
  }

  const invalidVersion = validateJsonRpcEnvelope({
    jsonrpc: '1.0',
    id: 1,
    method: 'ping',
  });
  assert.equal(invalidVersion.valid, false);
  if (!invalidVersion.valid) {
    assert.equal(invalidVersion.errorResponse.error.code, -32600);
  }
});

test('validateToolCallArguments checks required fields, model allowlist, and set_claude_api_key', () => {
  const missingTask = validateToolCallArguments('claude_self_improve', {
    task: '   ',
  });
  assert.equal(missingTask.valid, false);

  const badModel = validateToolCallArguments('claude_query', {
    prompt: 'Analyze lock contention',
    model: 'unknown-model-99',
  });
  assert.equal(badModel.valid, false);

  const validSetKey = validateToolCallArguments('set_claude_api_key', {
    apiKey: 'user_personal_key_12345',
  });
  assert.equal(validSetKey.valid, true);

  const validChatGptAsk = validateToolCallArguments('claude_ask', {
    prompt: 'Review this lock-free queue for ChatGPT',
    model: 'claude-opus-4-1',
  });
  assert.equal(validChatGptAsk.valid, true);

  const validSelfImprove = validateToolCallArguments('claude_self_improve', {
    task: 'Optimize token bucket rate limiter in TypeScript',
    iterations: 2,
  });
  assert.equal(validSelfImprove.valid, true);
  if (validSelfImprove.valid) {
    assert.equal(validSelfImprove.normalizedArgs.model, 'claude-sonnet-4-5');
    assert.equal(validSelfImprove.normalizedArgs.iterations, 2);
    assert.equal(validSelfImprove.normalizedArgs.focusDimension, 'correctness-and-security');
  }
});

test('resolveUserApiKey prioritizes per-call, connector header, and --api-key CLI flag', () => {
  const fromCli = resolveUserApiKey({
    cliArgs: ['--api-key', 'user_cli_key_999'],
  });
  assert.equal(fromCli, 'user_cli_key_999');

  const fromBearer = resolveUserApiKey({
    bearerHeader: 'Bearer user_connector_key_888',
    cliArgs: ['--api-key', 'user_cli_key_999'],
  });
  assert.equal(fromBearer, 'user_connector_key_888');

  const fromToolArg = resolveUserApiKey({
    toolArgKey: 'user_per_call_key_777',
    bearerHeader: 'Bearer user_connector_key_888',
  });
  assert.equal(fromToolArg, 'user_per_call_key_777');
});

test('evaluateRubricImprovement calculates monotonic quality gains', () => {
  const metrics = evaluateRubricImprovement({
    initialText: 'function query(sql) { return db.exec(sql); }',
    critiquePoints: [
      'SQL injection via raw string concatenation',
      'Missing timeout and error boundary handling',
      'No input schema validation',
    ],
    refinedText:
      'async function query(sql: string, params: unknown[]) { try { validateSchema(sql); return await db.executeParameterized(sql, params, { timeout: 2500 }); } catch (error) { throw redactError(error); } }',
    iterations: 2,
  });

  assert.equal(metrics.finalScore > metrics.initialScore, true);
  assert.equal(metrics.improvementDelta, metrics.finalScore - metrics.initialScore);
  assert.equal(metrics.defectsResolved, 3);
});

test('generateCodexConfigToml and generateStandardMcpJson embed per-user --api-key and Bearer slots', () => {
  const toml = generateCodexConfigToml({
    serverName: 'claude_bridge',
    transport: 'http',
    endpointUrl: 'http://localhost:3000/mcp',
    defaultModel: 'claude-sonnet-4-5',
    maxIterations: 2,
    enableRateLimitGuard: true,
    enableSecretRedaction: true,
  });
  assert.equal(toml.includes('[mcp_servers.claude_bridge]'), true);
  assert.equal(toml.includes('Bearer <ENTER_YOUR_CLAUDE_API_KEY_HERE>'), true);

  const jsonStr = generateStandardMcpJson({
    serverName: 'claude-bridge',
    transport: 'stdio',
    endpointUrl: 'http://localhost:3000/mcp',
    defaultModel: 'claude-opus-4-1',
    maxIterations: 3,
    enableRateLimitGuard: true,
    enableSecretRedaction: true,
  });
  const parsed = JSON.parse(jsonStr);
  assert.equal(parsed.mcpServers['claude-bridge'].args.includes('--api-key'), true);
});

test('normalizeGitHubRepoSlug sanitizes HTTPS, SSH, and unsafe input', () => {
  assert.equal(
    normalizeGitHubRepoSlug('https://github.com/kesarisanganand/claude-bridge-mcp.git'),
    'kesarisanganand/claude-bridge-mcp'
  );
  assert.equal(
    normalizeGitHubRepoSlug('git@github.com:acme-org/claude-mcp.git'),
    'acme-org/claude-mcp'
  );
  assert.equal(
    normalizeGitHubRepoSlug('acme/repo; rm -rf /'),
    'acme/reporm-rf'
  );
  assert.equal(normalizeGitHubRepoSlug('not-a-repo'), '');
});
