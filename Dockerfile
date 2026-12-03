FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dependencies
COPY server.js persist.js start.js glyphs.json countries.json ./
COPY fonts ./fonts
COPY vendor ./vendor
COPY i18n.json pdf.js mockup.jpg mockup-20x10.jpg mockup-30x15.jpg mockup-40x20.jpg mockup-50x25.jpg mockup-60x30.jpg ./
ENV DATA_DIR=/data
CMD ["node","start.js"]
