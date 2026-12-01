# SeeForMe — Local Setup & Cloud Deployment Guide

## 1. Local Development Setup

### Backend (SQLite + In-Memory Cache)
```bash
cd backend
cp .env.example .env
# Optional: Add your free Google AI Studio GEMINI_API_KEY in .env
.venv/bin/alembic upgrade head
.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
OpenAPI docs will be available at `http://localhost:8000/docs`.

### Mobile (Expo SDK + TypeScript)
```bash
cd mobile
cp .env.example .env
# Set EXPO_PUBLIC_API_URL to http://localhost:8000/api/v1 (or your LAN IP for physical devices)
npm start
```
> **Note:** Native features such as `expo-camera`, `expo-audio`, `expo-secure-store`, and `expo-notifications` are best verified on an **Expo Development Build** (`npx expo run:ios` / `npx expo run:android` or `eas build --profile development`), rather than assuming Expo Go supports every native capability.

---

## 2. Free Cloud Deployment Architecture (PostgreSQL + Redis + Free AI Tiers)

### Free PostgreSQL (Neon or Supabase)
1. Create a free PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com).
2. Set `DATABASE_URL` in backend environment variables:
   ```text
   DATABASE_URL=postgresql+psycopg://<user>:<password>@<host>:5432/seeforme?sslmode=require
   ```
3. Run Alembic migrations against the cloud database:
   ```bash
   .venv/bin/alembic upgrade head
   ```

### Free Redis (Upstash)
1. Create a free Redis database on [Upstash](https://upstash.com).
2. Set `REDIS_URL`:
   ```text
   REDIS_URL=rediss://default:<password>@<endpoint>:6379
   ```

### Free AI Provider Keys (Server-Side Only)
- **Primary Multimodal Vision / OCR / Conversation:** Get a free API key from [Google AI Studio](https://aistudio.google.com/) and set `GEMINI_API_KEY`.
- **Optional Fast Whisper STT:** Get a free key from [Groq](https://console.groq.com/) and set `GROQ_API_KEY`.
- **Optional OpenRouter / OCR.space fallbacks:** Set `OPENROUTER_API_KEY` and/or `OCR_SPACE_API_KEY`.
- In production, set `APP_ENV=production` and `DEV_SIMULATED_AI=false`.

### Deploying FastAPI
Deploy `backend/` to Render, Railway, or Fly.io with start command:
```bash
alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

### Building Android & iOS Binaries with EAS Build
```bash
cd mobile
npx eas login
npx eas build --platform android --profile preview   # Shareable APK
npx eas build --platform android --profile production # Play Store AAB
npx eas build --platform ios --profile production     # App Store IPA
```
