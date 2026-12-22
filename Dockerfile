FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run check && npm test && npm run build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3040 DATA_DIR=/data
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
# für die Einrichtung auf der Kommandozeile
COPY --from=build /app/src/core ./src/core
COPY --from=build /app/src/i18n ./src/i18n
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3040
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:3040/api/health || exit 1
CMD ["node", "server.js"]
