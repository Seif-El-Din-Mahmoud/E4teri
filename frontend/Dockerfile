# stage 1: build
FROM docker.io/library/node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# stage 2: serve
FROM docker.io/nginxinc/nginx-unprivileged:alpine
ENV BACKEND_HOST=backend \
    BACKEND_PORT=4000
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 8080