FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dependencies
COPY *.js *.json ./
COPY og.png ./
COPY fonts ./fonts
COPY flags ./flags
COPY vendor ./vendor
ENV DATA_DIR=/data
CMD ["node","start.js"]
