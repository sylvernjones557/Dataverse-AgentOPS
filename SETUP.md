# DATAVERSE — AGENTOPS Setup

Event evaluation workspace for a dual-round agent hackathon.

**There are no AI features in this app.** No Gemini calls, no backend, no API keys beyond the public Firebase web config. Everything runs in the browser against Firestore.

## 1. Local

Verified on Node 22.20. `npm install` prints `EBADENGINE` warnings because some Firebase
packages declare Node >=24.12 — the build works on 22; upgrade to Node 24 to silence them.
The 4 `npm audit` "high" findings are all the transitive `@grpc/grpc-js` advisory via Firebase;
`npm audit fix --force` would downgrade Firebase to v9 (breaking). That grpc transport is not
used by this browser-only app, so it is intentionally left as-is.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # produces dist/
npm run typecheck  # tsc --noEmit
```

The app has **no environment variables** — see `.env.example`. Firebase settings are in `firebase-applet-config.json`.

## 2. Firebase Console (one-time, requires account access)

Project: `model-province-cg33w`. The app uses a **named** Firestore database:
`ai-studio-6606246c-72a7-4058-81ae-c1b2ec86f920`.

1. **Firestore Database** — confirm that database exists in native mode. Check with `firebase firestore:databases:list`. If missing, create it with `firebase firestore:databases:create ai-studio-6606246c-72a7-4058-81ae-c1b2ec86f920 --location <region>`.
2. **Authentication → Sign-in method** — enable **Google** and **Email/Password**.
3. **Authentication → Settings → Authorized domains** — add `localhost` and every deployment domain.
4. **Deploy security rules** (these are the real authorization layer, not the React UI):
   ```bash
   npm install -g firebase-tools   # only if `firebase` is not on PATH
   firebase login
   firebase deploy --only firestore:rules
   ```
   `firebase.json` already targets the named database. Deploying to the wrong (default) database will make every write fail.
5. **First admin** — sign in with Google using the email in `PRIMARY_ADMIN_EMAIL` (`src/context/EvaluationContext.tsx`, ~line 85) and matching `firestore.rules` (~line 51). On first login the app bootstraps `/admins/{uid}`, `eventConfig/public`, `eventState/current`, `judges`, `partitions` and `counters`. If the owner email differs, change **both** places before first login.
6. **Judges** — create them in Settings → Judge accounts. The seeded emails use a fake `@judge.agentops.local` domain; replace them with real addresses. Judge accounts use Email/Password via a secondary Firebase app so the admin session is preserved.

## 3. Security notes

- The `apiKey` in `firebase-applet-config.json` is a **public web key** — that is normal. Access is controlled by `firestore.rules`.
- Never commit a service-account JSON or private key.
- Granting another admin currently requires a manual write to `/admins/{uid}` (the UI action `addAdminUser` exists but has no button).

## 4. Repository rules

- `main` is the clean reference — do not commit to it. Work happens on `improve/ai-studio-app`.
- No automated tests exist yet. Verify changes with `npm run build` and `npm run typecheck` before committing.
- There is no URL routing: refresh resets to the Overview view.
