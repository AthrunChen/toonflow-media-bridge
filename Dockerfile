FROM node:22-alpine
LABEL org.opencontainers.image.source="https://github.com/AthrunChen/toonflow-media-bridge" \
      org.opencontainers.image.description="Zero-dependency CLI and stdio MCP server bridging Toonflow AI short-drama text, image, and video workflows across frontier models" \
      org.opencontainers.image.licenses="MIT" \
      io.modelcontextprotocol.server.name="io.github.AthrunChen/toonflow-media-bridge"
WORKDIR /app
COPY package.json ./
COPY bin ./bin
COPY src ./src
USER node
ENTRYPOINT ["node", "/app/bin/toonflow-media-bridge.mjs", "mcp"]
