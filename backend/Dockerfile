FROM docker.io/library/node:22-alpine

ENV NODE_ENV=production \
    PORT=4000

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# writable folder for log files, create it and set ownership to the node user
RUN mkdir -p /app/logs && chown -R node:node /app/logs

USER node

EXPOSE 4000

CMD ["node", "index.js"]