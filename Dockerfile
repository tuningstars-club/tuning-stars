FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dependencies
COPY server.js persist.js start.js glyphs.json countries.json ./
ENV DATA_DIR=/data
CMD ["node","start.js"]
