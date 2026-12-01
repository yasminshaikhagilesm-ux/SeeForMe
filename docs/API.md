# SeeForMe API Reference

Base prefix: `/api/v1` (Interactive OpenAPI/Swagger UI available at `/docs` and `/redoc`).

## System
- `GET /health` — Service health, cache backend (`redis` or `memory`), and whether live AI keys or dev simulation are active.

## Authentication
- `POST /api/v1/auth/register` — Register user (`email`, `password`, `full_name`, optional `device_name`). Returns JWT + user.
- `POST /api/v1/auth/login` — Authenticate user and create revocable session.
- `POST /api/v1/auth/guest` — Create a temporary guest/demo session (`preferred_language`).
- `POST /api/v1/auth/logout` — Revoke active JWT session (`Authorization: Bearer <token>`).
- `GET /api/v1/auth/me` — Get current authenticated user profile.
- `POST /api/v1/auth/forgot-password` — Generate password reset token (`dev_reset_token` returned only outside production).
- `POST /api/v1/auth/reset-password` — Complete password reset using `reset_token`.

## AI Assistance
All AI endpoints require Bearer auth, validate uploads, strip EXIF metadata, and return a validated `AIResponse`:
```json
{
  "response_text": "string",
  "spoken_response": "string",
  "detected_objects": [{"label": "string", "confidence": 0.9, "position_hint": "ahead"}],
  "extracted_text": "string",
  "text_chunks": ["string"],
  "confidence": 0.85,
  "intent": "worldlens",
  "warnings": ["string"],
  "requires_human_assistance": false,
  "suggested_follow_up": ["string"],
  "session_id": "uuid",
  "history_id": "uuid",
  "provider_info": {"provider": "gemini_free", "model": "gemini-2.5-flash", "is_simulated": false}
}
```
- `POST /api/v1/ai/analyze-image` — Multipart (`file`, `question`, `feature`, `language`, `session_id`).
- `POST /api/v1/ai/read-text` — ReadAnything OCR + long-document `text_chunks`.
- `POST /api/v1/ai/identify-object` — SmartShop product/label identification.
- `POST /api/v1/ai/recognize-currency` — CurrencySense banknote check with low-confidence guardrails.
- `POST /api/v1/ai/conversation` — Context-aware follow-up (`session_id`, `message`, `feature`, `language`).
- `POST /api/v1/ai/transcribe-audio` — Speech-to-text (`file`, `language`).
- `POST /api/v1/ai/synthesize-speech` — Speech synthesis descriptor / TTS provider hook.
- `WS /api/v1/ws/assistant?token=<jwt>` — Real-time authenticated conversational WebSocket.

## History
- `GET /api/v1/history` — Paginated assistance history (`limit`, `offset`).
- `GET /api/v1/history/{id}` — Retrieve single history entry.
- `DELETE /api/v1/history/{id}` — Delete a single history entry.
- `DELETE /api/v1/history` — Delete all history entries for current user.

## Preferences
- `GET /api/v1/preferences` — Retrieve language, voice, speaking speed, text scale, high contrast, reduced motion, haptics, theme, and history retention settings.
- `PATCH /api/v1/preferences` — Update any preference field.

## Human Connect & Consents
- `GET /api/v1/trusted-contacts` — List trusted contacts.
- `POST /api/v1/trusted-contacts` — Add trusted contact.
- `DELETE /api/v1/trusted-contacts/{id}` — Delete trusted contact.
- `POST /api/v1/assistance/request` — Request assistance with explicit `camera_share_consented` and `location_share_consented` flags.
- `POST /api/v1/consents` — Record auditable consent (`camera_sharing`, `location_sharing`, `history_retention`).
