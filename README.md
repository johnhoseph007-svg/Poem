# JJ_THE ONE - Poetry Platform

Executive, international, zero-capital poetry platform. Poems + instrumental audio, immersive reading, comments, ratings, commissions, donations, premium poems.

## Stack (all free, no credit card needed)
| Layer | Service |
|---|---|
| Frontend | Cloudflare Pages (static) |
| Backend | Cloudflare Workers + D1 (SQLite) |
| File/audio storage | Filebase (S3-compatible, 5GB free, free egress) |
| Payments | External links (Buy Me a Coffee / Ko-fi / PayPal / M-Pesa) |
| Email (magic links) | Resend free tier (100/day) |

## Repo layout
- `frontend/` - static site. Deploy to Cloudflare Pages.
- `backend/` - Worker API. Deploy with Wrangler.
- `docs/FEATURES.md` - complete feature specification.

## Setup (do after uploading to GitHub)

### 1. Backend - D1 database
```
cd backend
npm install
npx wrangler login
npx wrangler d1 create jj_poetry        # copy the database_id
# paste database_id into wrangler.toml
npx wrangler d1 execute jj_poetry --file=schema.sql
```

### 2. Backend - secrets (one time)
```
npx wrangler secret put SESSION_SECRET     # any long random string
npx wrangler secret put ADMIN_EMAIL        # your email - only this email gets admin/studio access
npx wrangler secret put FILEBASE_KEY       # Filebase S3 access key
npx wrangler secret put FILEBASE_SECRET    # Filebase S3 secret key
npx wrangler secret put EMAIL_API_KEY      # Resend API key (required for secure sign-in)
```

### 3. Backend - deploy
```
npx wrangler deploy
# copy your worker URL: https://jj-the-one-api.<subdomain>.workers.dev
```

### 4. Frontend - configure API
Edit `frontend/js/config.js` -> set `API_URL` to your worker URL.
Edit `wrangler.toml` -> set `ALLOWED_ORIGIN` to your future Pages URL (or `*` temporarily).

### 5. Frontend - deploy to Pages
Cloudflare dashboard -> Workers & Pages -> Create -> Pages -> Connect Git (or direct upload of the `frontend/` folder). Your site: `https://<project>.pages.dev`.

### 6. Filebase bucket (media + encrypted backups)
- Create one bucket named `jj-the-one-media` and make it public-read so poem audio and covers can load.
- Configure its CORS policy to allow `PUT` from `https://poem-4mi.pages.dev` with the `Content-Type` header so Studio uploads work from the browser.
- Media is stored under `covers/` and `audio/`. Daily D1 backups are stored under `backups/` in the same bucket, but are AES-GCM encrypted before upload because the bucket is public-read. The encryption key is derived from the private `FILEBASE_SECRET` Worker secret. Keep that secret private and preserve it securely if you need to decrypt old backups.
- `FILEBASE_BUCKET` and `PUBLIC_AUDIO_BASE` are set in `backend/wrangler.toml`. No second bucket is required.
### 7. First admin login
- Open your site -> Sign in -> enter the ADMIN_EMAIL -> magic link arrives -> studio unlocks at `/admin.html`.

## Notes
- Secure sign-in requires `EMAIL_API_KEY`. The production API never returns magic codes to the browser. The default sender uses Resend’s `onboarding@resend.dev` test sender; to send to arbitrary readers, configure a sender identity/domain verified with Resend.
- The Pages frontend proxies `/api/*` through a same-origin Pages Function so session cookies work reliably on mobile browsers. `_routes.json` keeps static assets outside Function invocation.
- Payments: replace placeholder links in `frontend/js/config.js` (BUYMEACOFFEE_URL etc.) with your real links when ready.
- Daily DB backup: scheduled worker dumps D1 to Filebase (cron in wrangler.toml).
- All phases of the roadmap live behind flags in `config.js` - everything ships now.
