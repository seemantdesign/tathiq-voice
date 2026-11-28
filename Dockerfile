# Builds and runs Tathiq. No secret keys are needed: without them it uses the
# in-memory store, the scripted AI and the browser's own speech (see README.md).

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Keys are read when the app runs, never baked into the image.
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/package.json /app/next.config.ts ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/src/server/pdf/fonts ./src/server/pdf/fonts
USER node
EXPOSE 3000
CMD ["npx", "next", "start"]
