# Mirror — Web Deployment & Builds (Vercel)

Ready-to-deploy Vercel repository for **Mirror** (Godot 4.7.2 HTML5/WebGL2 build + server-side OpenAI `/api/chat` proxy + downloadable Windows and Android builds).

## What's Inside

- `public/` — Godot 4.7.2 single-threaded Web (HTML5/WASM/WebGL2) release export (`index.html`, `index.js`, `index.wasm`, `index.pck`)
- `public/downloads/` — Direct downloads page (`/downloads/`) with `Mirror.zip` (Windows x86_64) and `Mirror.apk` (Android arm64-v8a)
- `api/chat.js` — Vercel Serverless Function proxying Mirror's `gpt-4o-mini` item readings and `gpt-4o` beat-by-beat stories to OpenAI while keeping API keys server-side (zero logging of user text or keys)
- `vercel.json` — Static output directory (`public`), `.wasm`/`.pck` headers, download attachment headers, and 30s function timeout

## Publish via GitHub Desktop & Deploy to Vercel

1. **Publish to GitHub (GitHub Desktop):**
   - Open **GitHub Desktop** → `File` → `Add Local Repository…` → select this folder (`mirror-web`).
   - Click **Publish repository** (keep **Keep this code private** unchecked for Public, or check it for Private).
2. **Import into Vercel:**
   - Go to [vercel.com/new](https://vercel.com/new) and import your `mirror-web` repository.
   - Framework Preset: **Other** (settings are automatically loaded from `vercel.json`).
3. **Add Environment Variables in Vercel:**
   - Open **Project Settings → Environment Variables** and add:
     - `OPENAI_API_KEY` — your OpenAI API key (shared fallback)
     - *(Optional)* `PERSONAL_WORLD_API_KEY` — dedicated key for batched `gpt-4o-mini` readings & personal world layout
     - *(Optional)* `ALTERNATE_WORLD_API_KEY` — dedicated key for `gpt-4o` beat-by-beat stories
     - *(Optional)* `ALLOWED_ORIGINS` — comma-separated list of allowed origins (e.g. `https://mirror-web.vercel.app`)
   - Click **Deploy** (or **Redeploy** after setting env vars).

## Offline Fallback

If no OpenAI environment variables are set on Vercel (or if a visitor toggles **Local-only mode** in Settings), Mirror automatically falls back to its on-device deterministic `LocalStoryBuilder` and local `EmotionReader`.
