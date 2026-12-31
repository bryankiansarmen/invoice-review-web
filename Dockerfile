FROM node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app ./
USER node
# All addresses of the container. Publish the port on 127.0.0.1 only, because nobody signs in.
CMD ["node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]
