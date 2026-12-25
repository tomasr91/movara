FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# De bouw maakt geen verbinding; het adres moet alleen bestaan.
RUN STANDALONE=1 DATABASE_URL=postgres://bouw npx next build \
 && npx esbuild scripts/migrate.ts --bundle --platform=node --format=cjs --external:pg-native --outfile=migrate.cjs

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/migrate.cjs ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --start-period=30s CMD wget -qO /dev/null http://127.0.0.1:3000/login || exit 1
# Werkt eerst de database bij. Lukt dat niet, dan start de app niet.
CMD ["sh", "-c", "node migrate.cjs && exec node server.js"]
