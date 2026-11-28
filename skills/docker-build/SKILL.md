---
name: Docker Build
description: Write an efficient Dockerfile or docker-compose file, and fix slow or bloated builds. Use when asked to containerize an app, write a Dockerfile, or shrink an image.
---

# Docker Build

The image should contain the app and nothing else. The build should be fast
twice a day, not once a week.

## Dockerfile

```dockerfile
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
```

## Rules

- Multi-stage build: build tools stay in the builder stage.
- Copy the manifest before the source. The dependency layer is cached until
  the manifest changes.
- Pin the base image by digest when reproducibility matters.
- Use the slim or alpine variant, then check what it broke (alpine and
  glibc-native modules do not mix).
- Run as a non-root user. `USER node` or a created user with a fixed UID.
- One process per container; do not run the app and a database in one image.
- Use `exec` form for `CMD`/`ENTRYPOINT` so signals reach the process.
- Do not copy `.git`, `node_modules`, build caches, test fixtures, or `.env`.
- Add a `.dockerignore` before the first build.
- `HEALTHCHECK` only if something else consumes it.
- Keep secrets out of `ENV` and `ARG`: they land in the image history. Use
  BuildKit secret mounts or runtime injection.

## Compose

- One file for local development: the app, its dependencies, a volume for
  hot reload, and the ports.
- Named volumes for state, not bind mounts, for databases.
- Healthchecks and `depends_on: condition: service_healthy` instead of sleeps.
- No hard-coded credentials; use `.env` for local values only.

## Output

The Dockerfile, the `.dockerignore`, and the commands to build and run it,
with the expected image size and build time.
