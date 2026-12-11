# FrameLine Studio

Cross-platform AI video generation and multi-track editing studio (**Web + iOS/Android**) supporting structured scripts up to **20 minutes (1200s)**, multilingual narration & subtitles, consistent `@CharacterName` direction, and cloud FFmpeg rendering.

## Monorepo Architecture

```text
frameline-studio/
├── package.json                  # npm workspaces root
├── tsconfig.base.json            # Shared strict TypeScript compiler defaults
├── .env.example                  # Shared environment reference
├── packages/
│   └── shared/                   # @frameline/shared (Web + Mobile + API)
│       └── src/
│           ├── types/            # Common, User, BrandKit, Character, Script, Timeline, Project
│           ├── constants/        # Matte Studio Theme tokens & Platform Presets
│           ├── utils/            # 20-min Pacing Engine, Timecode HH:MM:SS:FF, Keyframes, Speed Curves, Magic Resize
│           ├── client/           # Cross-platform typed REST client (FrameLineApiClient)
│           └── __tests__/        # Node test suite
├── apps/
│   ├── api/                      # @frameline/api (Node, Express, TypeScript, Mongoose, SSE Sync, FFmpeg)
│   │   └── src/
│   │       ├── config/           # Typed env & MongoDB connection manager
│   │       ├── middleware/       # JWT Bearer/Query auth & Zod error handler
│   │       ├── models/           # User, BrandKit, Character, Project, MediaAsset, Job
│   │       ├── repositories/     # Dual Mongoose + In-Memory fallback store with syncVersion guard
│   │       ├── routes/           # Auth, Projects, Characters, BrandKits, Media, Jobs, Templates
│   │       ├── services/
│   │       │   ├── ai/           # Pluggable LLM / Video / TTS adapters (Mock Mode default)
│   │       │   ├── queue/        # Concurrency-controlled async worker queue
│   │       │   ├── render/       # Server-side FFmpeg multi-track renderer (720p–4K + SRT/VTT)
│   │       │   └── sync/         # Real-time Web <-> Mobile SSE event bus
│   │       └── __tests__/        # Schema, API E2E, and Web-Mobile Sync tests
│   ├── web/                      # @frameline/web (React + Vite + Tailwind + Zustand + Hybrid Editor)
│   └── mobile/                   # @frameline/mobile (Expo + NativeWind + Reanimated + expo-video)
```

## Quick Start (Local Development)

```bash
# 1. Install workspace dependencies
npm install

# 2. Build packages, typecheck all 4 workspaces, and run tests
npm run build
npm run typecheck
npm run test

# 3. Start Backend API (port 4000; Mock AI + FFmpeg + MongoDB or In-Memory fallback)
npm run dev:api

# 4. Start Web Studio (port 5173, proxies /api and /storage -> localhost:4000)
npm run dev:web

# 5. Start Expo Mobile Studio
npm run dev:mobile
```

## Video Platform Capabilities Synthesized

| Inspired By | Included in FrameLine Studio |
| --- | --- |
| **CapCut** | AI Auto-Captions (word highlight + multilingual), 6-track timeline, Speed Curves + optical flow, quick transitions, Freeze/Reverse/Compound clips |
| **VN Video Editor** | Frame-accurate `HH:MM:SS:FF` scrubbing, Keyframe animation curves, `.cube` LUT + color grading + adjustment tracks, Chroma Key, Masking, Audio beat markers |
| **Canva Video** | Drag-and-drop canvas overlays (Text, Shapes, Lower Thirds, Badges), Magic Resize (`16:9` / `9:16` / `1:1` / `4:5` / `21:9`) with safe-zone clamping, Brand Kits, Project Templates |
| **Descript** | Word-level Transcript-to-Timeline sync, filler-word & silence auto-trimming, Studio Sound voice isolation & dialogue leveler |
| **Runway Gen-4 & Resolve / Premiere** | `@CharacterName` + World/Location visual consistency seeds, per-scene Director Camera Controls, Auto Audio Ducking, YouTube Chapter Markers, `-14 LUFS` cloud FFmpeg export |
