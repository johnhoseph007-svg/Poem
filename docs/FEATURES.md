# 🖋️ The Poet's Website — Complete Features Document
### Executive, International, Zero-Capital Poetry Platform
**Version:** 1.0 (Feature Freeze for Development)
**Status:** ✅ Approved by owner — awaiting green light to start coding

---

## 1. 🎯 Vision & Identity

A world-class, executive poetry platform where a poet publishes poems paired with evocative instrumental audio, reaching an international audience in a premium, immersive experience. Every design decision serves one word: **PROFESSIONAL**.

**Core experience:** A reader opens a poem → soft instrumental fades in → the poem reveals elegantly → they rate, comment, share, and fall in love with the craft.

---

## 2. 🏗️ Tech Stack (Zero-Capital — 100% Free Tier)

| Layer | Technology | Free Tier Reality |
|---|---|---|
| Frontend hosting | **Cloudflare Pages** | Unlimited static requests, free `*.pages.dev` subdomain |
| Backend API | **Cloudflare Workers** | 100,000 requests/day free |
| Database | **Cloudflare D1** (SQLite) | 5M rows read/day, 100K writes/day free |
| File/audio storage | **Filebase** (S3-compatible, no credit card required) | 5 GB storage free, **completely free egress** (audio streaming costs $0), 100K writes/mo, 1M reads/mo |
| Caching/sessions | **Cloudflare KV** | Included free tier |
| Auth | Passwordless magic links (Workers + D1 sessions + JWT cookie) | Free |
| Transactional email | Resend / similar (free tier: ~100 emails/day) | Free at launch scale |
| Media handling | Cloudflare Images (free tier) or optimized R2 assets | Free |
| Domain at launch | Free `*.pages.dev` / `*.workers.dev` | $0 — custom domain later optional (~$10/yr) |
| Payments | External payment links (see §6) | Free to set up |

> **Cost at launch: $0.00.** The stack scales to thousands of daily readers before a single cent is needed.

**Frontend framework recommendation:** Astro or Next.js (static-first = fast, SEO-perfect, free on Pages) + Tailwind CSS.

---

## 3. 🌐 Public Website Features

### 3.1 Poem Catalog
- Elegant poem cards displaying: cover art/thumbnail, title, category badge, mood tag, star rating, ♪ audio indicator, 👁 views counter, read-time estimate, audio duration, publish date.
- Multiple gallery layouts (grid / editorial list) with smooth transitions.
- Filters: **Category**, **Mood**, **Language**, **Has audio**, **Most loved**, **Newest**, **Longest/Shortest**.
- **Smart search bar** — searches titles, excerpts, tags, moods, and categories.

### 3.2 The Immersive Reading Experience ⭐ (Signature Feature)
- Full-screen, distraction-free reading mode.
- On open: the published instrumental **fades in and loops softly** as the poem is revealed — the poem + sound perform together.
- Optional **line-by-line / stanza-by-stanza reveal** synchronized with the music.
- Playback controls: play/pause, volume, loop.
- Reading themes: **Dark / Light / Sepia** (reader preference, remembered).
- Typography controls: 3 curated font styles (classic serif, modern, handwritten), font-size slider.
- Auto-scroll (optional, speed-adjustable) so the poem flows hands-free with the music.
- Progress bar + estimated read time.
- End-of-poem moment: gentle closing animation + rating prompt + share buttons.

### 3.3 Discovery & Engagement
- **Featured Poem of the Day/Week** — curated from admin studio, hero placement on homepage.
- **Trending** — auto-ranked by ratings, comments, and views.
- **Most Loved** — highest-rated of all time.
- **Browse by Mood** — Melancholy, Hope, Love, Rebellion, Faith, Nature, Celebration... (mood-tagged by admin).
- **Share buttons** — WhatsApp, X, Facebook, Telegram, native copy-link. Every poem gets its own SEO-friendly URL.
- **Views counter** 👁 — live view count on every poem card and poem page; smart counting (unique readers per poem, bot filtering); displayed subtly but proudly — social proof that the work is being felt.
- **Like button** — one-tap love (heart).
- **Rating system** — 1–5 stars with optional short review text ("this is legit 🔥").
- **Comment section** — per-poem discussion; readers give feedback and improvement suggestions to the poet.
- **Request a Poem** — readers submit poem requests (topic, occasion, mood, dedication). Feeds the content pipeline and doubles as commission leads.
- **Newsletter signup** — "A new poem in your inbox every Sunday." Email collection for audience building.
- **Guestbook / Testimonials wall** — site-wide praise and messages to the poet.

### 3.4 Site Pages
- **Home** — hero with featured poem, latest poems, trending strip, mood browser, newsletter CTA.
- **About the Poet** — your story, portrait, journey, philosophy. Executive personal-brand page.
- **Poem catalog** — browse/search/filter.
- **Individual poem page** — the immersive experience.
- **Commissions** — order a personalized poem.
- **Donate / Support** — support the poet.
- **Premium Poems** — locked exclusive content.
- **Contact** — for media, collaborations, business.
- **Request a poem** — reader-submitted poem ideas.
- **Auth** — magic-link login (see §5).
- **Copyright & Privacy policy** pages.

---

## 4. 🔐 Accounts & Authentication (Recommended Design)

- **Browsing is 100% anonymous** — no account needed to read, search, or share.
- **Passwordless magic-link login** — one-click email link, no passwords anywhere. Session via secure HTTP-only JWT cookie.
- Account needed only for: rating, commenting, tracking commissions, unlocking premium poems.
- Optional display name + avatar (initial-based, auto-generated — zero storage cost).
- Sessions stored in D1; rate-limiting via KV to stop spam/abuse.
- Admin account: single, hardened, separate auth path (magic link to owner's email only) — the studio is never publicly reachable.

---

## 5. 🎛️ Admin Studio (Private Poet's Cockpit)

- **Dashboard** — total poems, views, ratings, comments, subscribers, commission requests, pending moderation.
- **Poem editor** — rich text (formatting, stanza control), title, excerpt, category, mood tags, language, cover art upload, live preview *exactly as readers will see it*.
- **Audio manager** — upload instrumental beat per poem, in-browser preview player, waveform display, volume normalization note, attach/detach/replace audio.
- **One-tap "+" upload** — create the finished poem + audio in any external app (phone/laptop), then tap **+** and drop both files in. Minimal friction publishing.
- **Publishing statuses** — Draft → Scheduled → Published → Archived. Schedule poems for future dates (e.g., auto-publish a Valentine's poem on Feb 14).
- **Multi-language fields** — poem, title, description in multiple languages so international readers get served in theirs.
- **Comment moderation** — approve/before-publish or after-publish review; delete abusive comments; reply to readers as the poet.
- **Analytics per poem** — views, unique readers, avg rating, likes, completion rate (how many finish the poem), audio play rate.
- **Newsletter manager** — compose and send the Sunday poem email; view subscriber count.
- **Request inbox** — reader poem requests; convert to commission, mark done, or archive.
- **Commission manager** — track orders: New → In progress → Delivered → Paid.
- **Site settings** — featured poem picker, mood list, category list, homepage hero text, social links.

---

## 6. 💰 Monetization (All Zero-Capital Friendly)

| Feature | How it works | Cost to set up |
|---|---|---|
| **Donations** | Buy Me a Coffee / Ko-fi / PayPal.Me / M-Pesa payment link buttons | $0 |
| **Custom poem commissions** | Request form (occasion, details, deadline) → poet quotes → payment via link → delivery. Workflow managed in studio. | $0 |
| **Premium poems** | Locked poems; reader pays a small unlock fee via payment link → gets permanent access tied to their account | $0 |
| **Sunday poem newsletter** | Free audience growth → future monetization | $0 |

> Payment links mean **no payment gateway integration needed at launch** — money goes straight to the poet's existing accounts. A proper integrated checkout can come later when revenue justifies it.

---

## 7. 🌍 Internationalization

- Launch language: **English**.
- Architecture is i18n-ready from day one: all UI strings externalized, per-poem language field, RTL support in the design system.
- Reader-facing UI translations and additional poem languages added on request (owner dictates rollout order).

---

## 8. 🔎 SEO, Performance & Professional Polish

- Static-first rendering — every poem is a crawlable, shareable URL (Open Graph tags with cover art → beautiful WhatsApp/Facebook previews).
- Sitemap.xml + robots.txt auto-generated.
- Meta titles/descriptions per poem.
- Lighthouse target: 95+ across all categories.
- Fully responsive: flawless on phone, tablet, laptop.
- Lazy-loaded audio and images; audio streamed from Filebase (free egress).
- Favicon + branded 404 page.
- Copyright notice on every poem ("© [Year] [Poet Name]. All rights reserved.").

---

## 9. 🛡️ Security & Abuse Prevention

- Honeypot + KV rate-limiting on comment/request/newsletter forms.
- Admin studio behind magic-link auth restricted to the owner's email.
- Input sanitization everywhere (XSS-safe rendering of poems/comments).
- R2 uploads restricted to audio/image MIME types + size limits.
- Daily D1 backup (free scheduled Worker → Filebase).

---

## 10. 🗄️ Data Model (D1 Tables)

`poems` · `poem_translations` · `poem_audio` · `categories` · `moods` · `users` · `sessions` · `comments` · `ratings` · `likes` · `poem_requests` · `commissions` · `premium_unlocks` · `newsletter_subscribers` · `testimonials` · `settings` · `analytics_events`

---

## 11. 🗺️ Development Roadmap (Phased)

**Phase 1 — MVP (The Showcase):** Catalog, poem pages with audio playback, categories + search, comments, ratings, likes, share, admin studio (editor + audio + publish), About/Contact pages, responsive executive UI.
**Phase 2 — The Experience:** Immersive reading mode (line reveal, themes, typography, auto-scroll), mood browsing, featured/trending, newsletter, request-a-poem, magic-link accounts.
**Phase 3 — The Business:** Commissions workflow, premium poem unlocks, donation integration, analytics dashboard, moderation tools, guestbook/testimonials.
**Phase 4 — The World:** Multi-language UI translations, SEO tuning, custom domain, integrated payments when revenue justifies.

---

## 12. ✅ Feature Freeze Sign-off

- [x] Catalog + categories + search
- [x] Poem + instrumental audio publishing
- [x] One-tap "+" external upload flow
- [x] Immersive reading experience with synchronized audio
- [x] Comments + ratings + likes
- [x] Views counter (👁) on poem cards and poem pages
- [x] Featured / Trending / Mood browsing
- [x] Magic-link reader accounts (anonymous browsing)
- [x] Newsletter + Request-a-Poem + Guestbook
- [x] Commissions + Donations + Premium poems
- [x] Admin studio with scheduling, moderation, analytics
- [x] SEO + responsive + executive UI
- [x] Cloudflare Workers + Pages + D1 + Filebase storage (zero capital, no credit card)
- [x] English launch, i18n-ready architecture

**Owner approval:** ______________  **Date:** ______________
**Green light to code:** ⬜ GO
