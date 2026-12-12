# VOXORA — AI Voice Studio 2.0

A fresh, responsive voice-studio project based on the latest VOXORA planning video. The visual direction follows **Purple Dark Premium**: near-black plum surfaces, violet highlights and restrained gold accents.

## Included

- Responsive desktop and mobile dashboard
- Text editor with 5,000-character limit and live word/character counts
- Language options: Bangla (Bangladesh), English (US/UK), Hindi
- Voice styles: Female, Male, Deep Narrator, Kids, Mature Storyteller, Funny/Cartoon
- Browser voice preview using the Web Speech API (depends on voices installed in the browser/device)
- Speed and pitch controls for browser preview
- Emotion selector (UI setting; provider-specific emotion mapping is not enabled in this starter)
- Device-local recent history with reuse and clear actions
- PWA manifest and service worker shell cache
- Optional secure ElevenLabs server integration for AI voice listing and MP3 generation
- Server-side API key handling, basic API rate limiting, request validation and security headers

## Requirements

- Node.js 20+
- npm
- For downloadable AI-generated MP3: an ElevenLabs account/API key and a voice ID available to that account

## Run locally

```bash
npm install
Copy `env.example.txt` to a new file named `.env` (keep the leading dot). On Windows PowerShell, run: `Copy-Item env.example.txt .env`.
npm start
```

Open `http://localhost:3000`.

Browser preview works without an AI provider. For AI MP3 generation, add your key to `.env` (created from `env.example.txt`):

```env
ELEVENLABS_API_KEY=your_private_key
ELEVENLABS_VOICE_ID=your_voice_id
```

Restart the server after changing `.env`. Keep `.env` private and never upload it to GitHub. If you use Git, rename `gitignore.template.txt` to `.gitignore` so local secrets and dependencies are excluded. If a key has ever been exposed, revoke it and create a new one.

When the provider key is configured, reload the page and choose an AI voice from the **AI Voice** list. Generate MP3 then download the result.

## Deploy

This project includes a Node/Express backend. Deploy it to a Node-capable host (for example, a service that supports Node web services), configure `ELEVENLABS_API_KEY` and optionally `ELEVENLABS_VOICE_ID` as private environment variables, and use `npm start`.

**Important:** Cloudflare Pages static hosting alone cannot run this Express server. To deploy on Cloudflare, use a compatible Worker/Pages Functions backend and adapt the `/api/*` routes; do not publish the API key in frontend files. A static-only deployment can still use browser preview, but MP3 generation will not work until the API routes are deployed.

## Verification checklist

- [ ] `npm install`
- [ ] `npm run check`
- [ ] `npm start` and open the local site
- [ ] Test browser preview with a device voice installed for each language
- [ ] Test history persistence after reload
- [ ] Configure provider key privately and test voice list + MP3 download
- [ ] Test mobile layout and PWA installation on HTTPS

## Known limitations (stated clearly)

- Browser speech preview is not a guaranteed MP3 export. The browser SpeechSynthesis API does not provide a portable audio file blob.
- Real downloadable AI audio requires a configured provider account, valid API key, voice ID and provider quota.
- Google sign-in, user database/cloud history, favorites synced across devices, and cloud storage are not implemented in this frontend starter. They require authentication/database services and deployment configuration.
- Pitch and voice-style selection affect browser preview; provider voices have their own characteristics. Provider-side pitch/emotion transformation is not claimed here.
