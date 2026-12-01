# SeeForMe — Production Release & Accessibility Checklist

## Accessibility Verification (VoiceOver & TalkBack)
- [ ] All primary tabs (`Home`, `Explore`, `History`, `Profile`) announce clear roles and hints.
- [ ] Central assistant orb announces current state (`Idle`, `Listening`, `Capturing`, `Processing`, `Speaking`, `Waiting for follow-up`, `Error`, `Offline`).
- [ ] No state is communicated solely via color (every banner/pill pairs icon + text).
- [ ] Minimum touch targets (`>= 48dp`) verified on all interactive buttons and chips.
- [ ] Dynamic text scaling tested at `100%`, `125%`, and `145%`.
- [ ] High-contrast mode and reduced-motion mode tested in both dark and light themes.
- [ ] Spoken AI playback can be interrupted immediately via "Stop Speaking".

## Security & Privacy Verification
- [ ] Zero AI provider keys present anywhere in `mobile/`.
- [ ] `APP_ENV=production`, `DEV_SIMULATED_AI=false`, and a strong random `JWT_SECRET_KEY` configured in backend.
- [ ] `DATABASE_URL` points to TLS-enabled PostgreSQL and `REDIS_URL` points to TLS-enabled Redis.
- [ ] Temporary uploaded images are stripped of EXIF metadata and purged after `TEMP_MEDIA_TTL_SECONDS`.
- [ ] Location permission is never requested during onboarding and is only sent when `location_share_consented=true` in Human Connect.

## Build & QA Checks
- [ ] Backend `pytest` integration suite passes (`backend/tests/`).
- [ ] Mobile TypeScript check passes (`npx tsc --noEmit`).
- [ ] Mobile Jest unit & component suite passes (`npm test`).
- [ ] EAS development/preview builds verified on physical Android and iOS devices (camera capture, microphone recording, TTS speech, SecureStore persistence).
