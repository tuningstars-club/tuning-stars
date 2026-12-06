FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dependencies
COPY server.js persist.js start.js glyphs.json countries.json ./
COPY fonts ./fonts
COPY flags ./flags
COPY vendor ./vendor
COPY i18n.json pdf.js share.js og.png regions.js dialcodes.js ./
ENV DATA_DIR=/data
CMD ["node","start.js"]
