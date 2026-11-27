FROM node:22-alpine

WORKDIR /app

# Prima solo i package*.json: così Docker rifà "npm install" solo se cambiano le dipendenze
COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

# Cartella degli mp3 caricati (in docker-compose è un volume, così i file non si perdono)
RUN mkdir -p uploads/songs && chown -R node:node /app
USER node

ENV NODE_ENV=production
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

CMD ["node", "src/server.js"]
