FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY config ./config
COPY public ./public
COPY scripts ./scripts
COPY src ./src
EXPOSE 8787
ENV HOST=0.0.0.0
ENV PORT=8787
CMD ["node", "src/server.js"]
