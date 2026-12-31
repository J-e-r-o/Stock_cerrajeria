# syntax=docker/dockerfile:1

# ---------- build ----------
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /build

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

COPY . .
# Empty: relative /api/... (vite dev proxy or nginx); set when the backend is on another origin
ARG VITE_API_URL=
RUN VITE_API_URL=$VITE_API_URL npm run build

# ---------- runtime ----------
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS runtime
WORKDIR /app

# Static server; vite preview is not meant for production
RUN npm install -g serve@14.2.8

COPY --from=build /build/dist /app/dist

USER node
ENV WEB_PORT=3000
EXPOSE 3000

# -s: unknown paths fall back to index.html (client-side routing)
CMD ["sh", "-c", "exec serve -s dist -l tcp://0.0.0.0:$WEB_PORT"]
