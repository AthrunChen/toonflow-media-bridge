FROM node:22-alpine
LABEL io.modelcontextprotocol.server.name="io.github.AthrunChen/toonflow-media-bridge"
WORKDIR /app
COPY package.json ./
COPY bin ./bin
COPY src ./src
USER node
ENTRYPOINT ["node", "/app/bin/toonflow-media-bridge.mjs", "mcp"]
