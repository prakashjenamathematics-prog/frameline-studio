FROM node:22-bookworm-slim

# Install FFmpeg for server-side 720p-4K MP4 rendering & audio synthesis
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/api/package.json apps/api/tsconfig.json ./apps/api/
COPY apps/web/package.json apps/web/tsconfig.json ./apps/web/
COPY apps/mobile/package.json ./apps/mobile/

RUN npm install --workspaces --include-workspace-root

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
COPY apps/web ./apps/web

RUN npm run build:shared && npm run build:api && npm run build:web

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

CMD ["npm", "run", "start", "--workspace=@frameline/api"]
