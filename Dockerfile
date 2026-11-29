FROM node:22-alpine

ARG SERVICE_PACKAGE
ENV SERVICE_PACKAGE=$SERVICE_PACKAGE
WORKDIR /workspace
RUN corepack enable && corepack prepare pnpm@11.22.0 --activate
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm db:generate
RUN pnpm --filter "$SERVICE_PACKAGE..." build
CMD ["sh", "-c", "pnpm --filter \"$SERVICE_PACKAGE\" start"]
