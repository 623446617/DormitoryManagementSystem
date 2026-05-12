FROM node:18-alpine AS frontend-builder
WORKDIR /build
COPY repo/frontend/package.json ./
RUN npm config set registry https://registry.npmmirror.com && npm install
COPY repo/frontend ./
RUN npm run build

FROM node:18-alpine AS backend-builder
WORKDIR /build
COPY repo/backend/package.json ./
RUN npm config set registry https://registry.npmmirror.com && npm install

FROM node:18-alpine
WORKDIR /app
RUN mkdir -p /app/frontend /app/backend /app/db

COPY --from=backend-builder /build/node_modules /app/backend/node_modules
COPY repo/backend /app/backend

COPY --from=frontend-builder /build/dist /app/frontend

ENV NODE_ENV=production
ENV PORT=3000

WORKDIR /app/backend
EXPOSE 3000
CMD ["node", "server.js"]
