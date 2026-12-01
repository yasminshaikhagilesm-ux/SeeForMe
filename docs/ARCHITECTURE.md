# SeeForMe — System Architecture & Implementation Decisions

> **Tagline:** "Your eyes, when you need them most."

## 1. Monorepo Structure

```text
SeeForMe/
├── mobile/                  # Expo + React Native + TypeScript + Expo Router mobile app
├── backend/                 # FastAPI + SQLAlchemy + Alembic + Provider-Independent AI Orchestrator
├── docs/                    # Architecture, API, Deployment, Release Checklist
├── .gitignore
└── README.md
```

## 2. Mobile Architecture (`mobile/`)

- **Framework:** React Native with Expo SDK, strict TypeScript (`"strict": true`), and **Expo Router** file-based navigation.
- **Primary Navigation:** 4 core tabs (`Home`, `Explore`, `History`, `Profile`), plus dedicated stacks for `onboarding`, `auth`, and module-focused sessions (`WorldLens`, `ReadAnything`, `SmartShop`, `CurrencySense`, `SafePath`, `MedAssist`, `HumanConnect`).
- **State Management:**
  - `Zustand` (`src/store/`) for client UI, assistant state machine (`idle`, `listening`, `capturing`, `processing`, `speaking`, `waiting_followup`, `error`, `offline`), onboarding/accessibility preferences, and auth/guest session state.
  - `TanStack Query` (`@tanstack/react-query`) for server state (history, preferences, trusted contacts, user profile) with offline-aware caching.
  - `React Hook Form` + `Zod` for accessible, validated auth, profile, and trusted-contact forms.
- **Native & Hardware Integrations:**
  - `expo-camera`: Accessible camera capture with torch/flash control and explicit permission rationale.
  - `expo-audio`: Voice recording and audio playback.
  - `expo-speech`: Zero-cost, low-latency, multilingual (English `en-IN`/`en-US`, Hindi `hi-IN`, extensible) on-device TTS with adjustable speech rate and immediate interruption support.
  - `expo-haptics`: Tactile state confirmation (listening start, shutter capture, completion, warning/error).
  - `expo-secure-store`: Encrypted token & session storage.
  - `React Native Accessibility APIs`: `AccessibilityInfo`, `accessibilityRole`, `accessibilityLabel`, `accessibilityHint`, `accessibilityLiveRegion`, `announceForAccessibility`, reduced-motion detection, dynamic font scaling, and high-contrast theme support.
- **Build Strategy:** Expo Development Builds (`expo-dev-client`) and **EAS Build** (`eas.json` for `development`, `preview`, `production` Android APK/AAB and iOS IPA).

## 3. Backend Architecture (`backend/`)

- **API Framework:** FastAPI (async) + Pydantic v2 schemas + OpenAPI/Swagger documentation (`/docs`, `/redoc`, `/openapi.json`).
- **Database & Migrations:**
  - SQLAlchemy 2.0 ORM + Alembic migrations.
  - **Production / Cloud Free Tier:** PostgreSQL (e.g., Neon or Supabase free tier) via `DATABASE_URL`.
  - **Local Testing & Development:** SQLite (`sqlite:///./seeforme_local.db`) out of the box when no local PostgreSQL server is running, sharing the exact same SQLAlchemy models and migrations.
- **Caching & Rate Limiting:**
  - **Production / Cloud Free Tier:** Redis (e.g., Upstash free tier) via `REDIS_URL`.
  - **Local Testing & Development:** Automatic thread-safe in-memory TTL store & sliding-window rate limiter fallback when `REDIS_URL` is unset or `memory://`.
- **Authentication & Security:**
  - Password hashing via PBKDF2/Argon2-compatible Passlib/bcrypt or `hashlib.scrypt` (zero native-build fragility) with constant-time verification.
  - JWT access tokens + database-backed revocable `sessions` table.
  - Strict upload validation (magic-byte + MIME + max payload size), temporary image directory with automatic TTL cleanup, no raw media persisted in history by default, and no secrets ever sent to the mobile client.

## 4. Database Schema (10 Normalized Entities)

1. `users` — Core user accounts, hashed passwords, active/verified flags.
2. `sessions` — Revocable auth sessions with token IDs (`jti`), expiry, and revocation timestamps.
3. `user_preferences` — Language (`en`, `hi`, extensible), voice ID, speech rate, text scale, high contrast, reduced motion, haptics, voice-first navigation, theme (`dark`/`light`/`system`).
4. `conversation_sessions` — Multi-turn visual memory sessions bound to a feature module (`worldlens`, `readanything`, `smartshop`, `currencysense`, `safepath`, `medassist`, `general`), short-lived visual context summary, and active state.
5. `conversation_messages` — Ordered user/assistant turns within a session with structured metadata.
6. `assistance_history` — User-facing saved session history (title, feature, question, response, optional ephemeral/expired image flag) with individual and bulk delete.
7. `trusted_contacts` — Emergency and trusted human contacts with relationship and priority.
8. `human_assistance_requests` — Requests for human help with explicit camera/location consent flags and status.
9. `user_consents` — Auditable consent records (`camera_sharing`, `location_sharing`, `history_retention`).
10. `usage_records` — Privacy-conscious usage telemetry (endpoint, feature, latency, token/provider metadata, zero sensitive content).

## 5. Provider-Independent AI Orchestrator (Free-Tier Ready)

```text
Mobile App
   │ (HTTPS / WSS + JWT)
   ▼
FastAPI Gateway (Auth, Rate Limit, File Validation)
   │
   ▼
AI Orchestrator (Context Manager + Intent Router)
   ├── VisionService      (Gemini Free Tier / OpenRouter Free / Dev Explicit Stub)
   ├── OCRService         (Gemini Vision OCR / OCR.space Free / Local Fallback)
   ├── ConversationService(Context-aware multi-turn LLM)
   ├── STTService         (Groq Whisper Free / Gemini Audio / Clarifying Error if unconfigured)
   ├── TTSService         (Edge-TTS / gTTS / Client Expo Speech synthesis descriptor)
   └── SafetyService      (Medical, SafePath, Currency confidence & anti-hallucination guardrails)
   │
   ▼
Validated Structured AIResponse
```

### Structured Response Contract
Every AI endpoint returns a validated schema:
- `response_text`: Full accessible text response.
- `spoken_response`: Concise, natural speech-optimized response.
- `detected_objects`: List of `{label, confidence, position_hint}`.
- `extracted_text`: Extracted OCR text (if applicable).
- `confidence`: Overall float `0.0 - 1.0`.
- `intent`: Classified module/intent.
- `warnings`: Safety, low-confidence, or disclaimer notices.
- `requires_human_assistance`: Boolean suggestion to invoke Human Connect.
- `suggested_follow_up`: Contextual next-question prompts.
- `session_id`: Active conversation session ID for follow-up visual memory.
- `provider_info`: Non-secret provider/mode metadata (`provider`, `is_simulated`).

### Free-Tier & Honest Unconfigured Handling
- Primary free-tier adapters target **Google Gemini API Free Tier** (`GEMINI_API_KEY`, e.g., `gemini-2.5-flash` for vision, OCR, and multimodal audio/text), **Groq Free Tier** (`GROQ_API_KEY`, e.g., `whisper-large-v3-turbo` for fast STT & Llama text), and **OCR.space Free Tier** (`OCR_SPACE_API_KEY`).
- When keys are absent:
  - In **production (`APP_ENV=production`)**, AI endpoints return an explicit, spoken-friendly `503 Service Unavailable` (`AI_PROVIDER_NOT_CONFIGURED`) without fabricating answers.
  - In **local development (`DEV_SIMULATED_AI=true`)**, an explicit development-mode adapter returns structured, clearly flagged (`is_simulated: true`) responses for end-to-end UI/flow verification, never pretending real inference occurred.

## 6. Key Engineering Decisions

1. **VoiceOver/TalkBack Coexistence:** Spoken AI output uses `expo-speech` with explicit audio-session management and an immediate "Stop Speaking" / tap-to-interrupt control so it never traps screen-reader focus.
2. **Wake-Word Honesty:** Mobile OS sandboxing prevents reliable always-on background wake-word detection in Expo without dedicated native hotword SDKs. SeeForMe provides an instant **hands-free active session loop** (auto-listen after speaking if enabled) and **large central tap / push-to-talk** activation, plus a clearly labeled foreground voice trigger when listening is active—never falsely claiming background always-listening.
3. **Safety Guardrails:** `SafetyService` enforces deterministic post-processing rules on `MedAssist` (never prescribe/change dosage, add professional consultation notice), `SafePath` (append mobility-aid disclaimer, never claim "completely safe"), and `CurrencySense` (require minimum confidence threshold before stating denomination).
