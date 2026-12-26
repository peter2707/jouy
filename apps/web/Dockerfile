# Build from the repository root: docker build -f apps/web/Dockerfile .
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile
# Next.js copies these into the pages at build time, so they must be known here. None are secret.
# The defaults suit the home server, where everything has one address. Azure sets its own.
ARG NEXT_PUBLIC_API_URL=/api
ARG NEXT_PUBLIC_AUTH_AUTHORITY=/auth/realms/jouy
ARG NEXT_PUBLIC_AUTH_CLIENT_ID=jouy-web
ARG NEXT_PUBLIC_AUTH_API_SCOPE=email
RUN pnpm --filter @jouy/shared build && pnpm --filter @jouy/web build

FROM node:22-alpine
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
