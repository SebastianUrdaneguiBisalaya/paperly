# syntax=docker/dockerfile:1
# Paperly for self-hosting: the web app (`apps/web`). Build and run it with `scripts/paperly.sh`.

# The source with its dependencies; also the image of the `tools` service (migrations and task deploys).
FROM oven/bun:1.4.2 AS source
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile

# The web app. `next build` loads the modules that validate the environment, so `.env` is mounted for this
# step only, as a build secret: it is never stored in an image layer.
FROM source AS build
ENV NEXT_TELEMETRY_DISABLED=1
RUN --mount=type=secret,id=env,target=/app/apps/web/.env.production \
	bun run --filter @paperly/web build

# The server: Next.js standalone output on Node.js, without the source or the build tools.
FROM node:24-slim AS web
WORKDIR /app
ENV NODE_ENV=production \
	NEXT_TELEMETRY_DISABLED=1 \
	HOSTNAME=0.0.0.0 \
	PORT=3000
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
