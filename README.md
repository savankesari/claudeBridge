# `claude-bridge-mcp` — Use Claude Inside ChatGPT, Claude & Codex (Every User Enters Their Own API Key)

**`claude-bridge-mcp`** is a standalone Model Context Protocol (MCP) server that lets any user add **Anthropic Claude models** (`claude-sonnet-4-5`, `claude-opus-4-1`, `claude-3-7-sonnet-latest`, `claude-3-5-haiku-latest`) and **AI-to-AI recursive self-improvement loops** directly into the **ChatGPT App**, **Claude Desktop / Claude Code**, or **OpenAI Codex CLI**.

No `.env` files are required—**every user simply enters their own Claude API key right when adding the MCP** (via `--api-key`, the Connector Authentication box, or in-chat via `set_claude_api_key`).

---

## How Each User Enters Their API Key When Adding the MCP

### 1. Adding in the ChatGPT App (Settings → Connectors → Add Custom MCP Server)
When adding the remote MCP server in the ChatGPT app:
1. Open **ChatGPT → Settings → Connectors → Add Custom MCP Server**.
2. Paste the MCP URL:
   - **Streamable HTTP URL**: `https://ais-pre-qojvt46oa2dt3wke2m4kgp-313056502166.asia-east1.run.app/mcp`
   - **SSE URL**: `https://ais-pre-qojvt46oa2dt3wke2m4kgp-313056502166.asia-east1.run.app/sse`
3. In ChatGPT's **Authentication / Bearer Token (API Key)** field on the Add Connector screen, the user pastes **their own Anthropic API key** (or sets header `Authorization: Bearer <YOUR_CLAUDE_API_KEY>`).
4. Or, if connecting with Authentication set to *None*, the user can simply tell ChatGPT in their first message:
   > *"Call `set_claude_api_key` with my key `<YOUR_KEY>`"* — and the key binds to their isolated MCP session!

---

### 2. Adding in Claude Code CLI (1-Line Command With Your Own Key)
Each user passes their own key right in the `--api-key` flag when adding the MCP:

```bash
claude mcp add claude-bridge -- npx -y tsx /path/to/claude-bridge-mcp/bin/claude-bridge-mcp.ts --api-key YOUR_CLAUDE_API_KEY
```

---

### 3. Adding in Claude Desktop / ChatGPT Desktop (`claude_desktop_config.json` / `.mcp.json`)
Each user puts their key directly in the `--api-key` argument when adding the MCP entry:

```json
{
  "mcpServers": {
    "claude-bridge": {
      "command": "npx",
      "args": [
        "-y",
        "tsx",
        "/ABSOLUTE/PATH/TO/claude-bridge-mcp/bin/claude-bridge-mcp.ts",
        "--api-key",
        "ENTER_YOUR_CLAUDE_API_KEY_HERE",
        "--model",
        "claude-sonnet-4-5"
      ]
    }
  }
}
```

---

### 4. Adding in OpenAI Codex CLI (`~/.codex/config.toml`)
Each user adds the MCP with their own `--api-key` argument:

```toml
[mcp_servers.claude_bridge]
command = "npx"
args = [
  "-y",
  "tsx",
  "/ABSOLUTE/PATH/TO/claude-bridge-mcp/bin/claude-bridge-mcp.ts",
  "--api-key",
  "ENTER_YOUR_CLAUDE_API_KEY_HERE",
  "--model",
  "claude-sonnet-4-5"
]
```

---

## Exposed MCP Tools

| Tool Name | What It Does Inside ChatGPT / Claude / Codex |
| :--- | :--- |
| **`set_claude_api_key`** | Lets any user enter or switch their personal Claude API key right inside the chat session if they didn't pass `--api-key` when adding the MCP. |
| **`claude_ask`** | Calls a specified Claude model (`claude-sonnet-4-5`, `claude-opus-4-1`, etc.) using the user's API key and returns Claude's response to ChatGPT/Codex. |
| **`claude_self_improve`** | **AI-to-AI Recursive Self-Improvement Loop**: The host AI sends its initial draft or problem; Claude critiques flaws, edge cases, and security gaps across $1\text{–}3$ passes and returns an upgraded synthesis. |
| **`claude_code_review`** | Sends source code to Claude for a strict security, concurrency, and correctness audit with patched code output. |
| **`claude_consensus_debate`** | Runs a structured two-AI adversarial debate (Proposer vs. Red-Team Critic) and outputs a verified consensus architecture. |

---

## Running the Standalone Server from GitHub

```bash
git clone https://github.com/<your-username>/claude-bridge-mcp.git
cd claude-bridge-mcp
npm install

# Run in local stdio mode with a user API key flag:
npx tsx bin/claude-bridge-mcp.ts --api-key YOUR_CLAUDE_API_KEY

# Or run as a multi-user HTTP/SSE MCP server where each connecting user supplies their own key via Bearer header or set_claude_api_key:
npx tsx bin/claude-bridge-mcp.ts --http --port 3333
```

---

## 1-Click Remote Connector Deployment (Docker / Cloud Run / Render)

Deploy the included `Dockerfile` so any ChatGPT App or Claude user can connect to your HTTPS `/mcp` or `/sse` URL using their own Anthropic API key:

```bash
docker build -t claude-bridge-mcp .
docker run -p 3333:3333 claude-bridge-mcp

# Verify health & MCP tool discovery:
curl http://localhost:3333/health
```

---

## License

Apache-2.0
