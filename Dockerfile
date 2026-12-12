# Production container for deploying claude-bridge-mcp as a multi-user
# ChatGPT / Claude Remote MCP Connector (/mcp Streamable HTTP & /sse)
FROM node:22-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev && npm install tsx

COPY bin ./bin

ENV PORT=3333
EXPOSE 3333

# Every connecting user supplies their own Anthropic API key via Connector Bearer auth
# or the set_claude_api_key MCP tool (no shared server key required).
CMD ["npx", "tsx", "bin/claude-bridge-mcp.ts", "--http", "--port", "3333"]
