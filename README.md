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
npx wrangler secret put FILEBASE_KEY       # from filebase.com (free, no card)
npx wrangler secret put FILEBASE_SECRET    # from filebase.com
npx wrangler secret put EMAIL_API_KEY      # from resend.com free tier (optional - dev mode works without it)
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

### 6. Filebase bucket (audio + covers + backups)
- Create account at filebase.com (no credit card)
- Create bucket named `jj-the-one-media`
- Make it public-read (bucket settings) so audio streams directly
- Set `PUBLIC_AUDIO_BASE` in wrangler.toml: `https://jj-the-one-media.s3.filebase.com/`

### 7. First admin login
- Open your site -> Sign in -> enter the ADMIN_EMAIL -> magic link arrives -> studio unlocks at `/admin.html`.

## Notes
- Dev mode: without EMAIL_API_KEY the magic code is returned by the API and shown on screen - fine for testing.
- Payments: replace placeholder links in `frontend/js/config.js` (BUYMEACOFFEE_URL etc.) with your real links when ready.
- Daily DB backup: scheduled worker dumps D1 to Filebase (cron in wrangler.toml).
- All phases of the roadmap live behind flags in `config.js` - everything ships now.
