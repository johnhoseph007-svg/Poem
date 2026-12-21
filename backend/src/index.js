import { presignGet, presignPut, putObject } from "./filebase.js";
import { sendMagicLink } from "./email.js";

const COOKIE = "jj_session";
const now = () => new Date().toISOString().replace("T", " ").slice(0, 19);
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });
const uuid = () => crypto.randomUUID().replace(/-/g, "");
const sha256 = async (s) => bufferToHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
function bufferToHex(buf) { return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""); }

function corsHeaders(env, req) {
  const origin = req.headers.get("Origin") || "";
  const allow = env.ALLOWED_ORIGIN === "*" ? origin : env.ALLOWED_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allow || "*",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
  };
}

async function bodyOf(req) { try { return await req.json(); } catch { return {}; } }

function getCookie(req, name) {
  const m = (req.headers.get("Cookie") || "").match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
  return m ? decodeURIComponent(m[1]) : null;
}

// ---------- Auth ----------
async function createSession(DB, userId) {
  const token = uuid() + uuid();
  const expires = new Date(Date.now() + 30 * 864e5).toISOString().replace("T", " ").slice(0, 19);
  await DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)").bind(token, userId, expires).run();
  return token;
}
async function currentUser(req, env) {
  const token = getCookie(req, COOKIE);
  if (!token) return null;
  const { results } = await env.DB.prepare(
    "SELECT u.id, u.email, u.name, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?"
  ).bind(token).all();
  if (!results.length) return null;
  if (results[0].expires_at < now()) { await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run(); return null; }
  return { id: results[0].id, email: results[0].email, name: results[0].name };
}
const isAdmin = (user, env) => user && env.ADMIN_EMAIL && user.email.toLowerCase() === env.ADMIN_EMAIL.toLowerCase();

// ---------- Rate limiting (KV, sliding window, fail-open) ----------
async function rateLimit(env, key, limit = 10, windowSec = 300) {
  try {
    const k = "rl:" + key;
    const n = parseInt((await env.KV.get(k)) || "0");
    if (n >= limit) return false;
    await env.KV.put(k, String(n + 1), { expirationTtl: windowSec });
    return true;
  } catch { return true; }
}

function mediaPublicUrl(value, env) {
  if (!value) return value;
  if (value.startsWith("/api/media/")) return value;
  try {
    const parsed = new URL(value);
    const bucket = env.FILEBASE_BUCKET || "jj-the-one-media";
    if (parsed.hostname !== bucket + ".s3.filebase.io" && parsed.hostname !== bucket + ".s3.filebase.com") return value;
    const key = decodeURIComponent(parsed.pathname.replace(/^\\//, ""));
    if (!/^(covers|audio)\\/[a-f0-9]{32}\\.[a-z0-9]{1,8}$/i.test(key)) return value;
    return "/api/media/" + key.split("/").map(encodeURIComponent).join("/");
  } catch { return value; }
}

const poemPublic = (p, userId = null, unlocked = false, env = {}) => ({
  id: p.id, slug: p.slug, title: p.title, excerpt: p.excerpt, category: p.category,
  moods: JSON.parse(p.moods || "[]"), language: p.language, cover_url: mediaPublicUrl(p.cover_url, env),
  audio_url: mediaPublicUrl(p.audio_url, env), audio_duration: p.audio_duration, featured: !!p.featured,
  premium: !!p.premium, price_cents: p.price_cents, views: p.views, likes_count: p.likes_count,
  rating_avg: p.rating_avg, rating_count: p.rating_count, comments_count: p.comments_count,
  read_seconds: p.read_seconds, published_at: p.published_at,
  locked: !!p.premium && !unlocked,
  body: p.premium && !unlocked ? "" : p.body,
});

// ---------- Routes ----------
export default {
  async fetch(req, env) {
    const C = corsHeaders(env, req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: C });
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    const seg = path.split("/").filter(Boolean);
    const user = await currentUser(req, env);
    try {
      // ===== Private Filebase media: stable URL -> short-lived signed GET =====
      if (path.startsWith("/api/media/") && req.method === "GET") {
        let key;
        try { key = path.slice("/api/media/".length).split("/").map(decodeURIComponent).join("/"); }
        catch { return json({ error: "Invalid media path." }, 400, C); }
        if (!/^(covers|audio)\\/[a-f0-9]{32}\\.[a-z0-9]{1,8}$/i.test(key)) return json({ error: "Media file not found." }, 404, C);
        const signedUrl = await presignGet(env, key, 3600);
        return new Response(null, { status: 302, headers: { Location: signedUrl, "Cache-Control": "private, no-store" } });
      }

      // ===== Health =====
      if (path === "/api/health") return json({ ok: true, site: env.SITE_NAME, time: now() }, 200, C);

      // ===== Auth: magic link =====
      if (path === "/api/auth/request" && req.method === "POST") {
        const { email } = await bodyOf(req);
        if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Valid email required" }, 400, C);
        if (!env.EMAIL_API_KEY) return json({ error: "Sign-in email is not configured yet. Add the EMAIL_API_KEY secret to the Worker to enable secure sign-in." }, 503, C);
        if (!(await rateLimit(env, "auth:" + String(email).toLowerCase(), 5, 900))) return json({ error: "Too many attempts. Try later." }, 429, C);
        const code = uuid().slice(0, 24);
        const expires = new Date(Date.now() + 15 * 60e3).toISOString().replace("T", " ").slice(0, 19);
        await env.DB.prepare("INSERT INTO auth_codes (code, email, expires_at) VALUES (?,?,?)").bind(code, email.toLowerCase(), expires).run();
        const origin = env.SITE_ORIGIN || new URL(req.headers.get("Referer") || "http://localhost").origin;
        const sent = await sendMagicLink(env, email.toLowerCase(), code, origin);
        return json({ ok: true, ...sent }, 200, C);
      }
      if (path === "/api/auth/verify" && req.method === "GET") {
        const code = url.searchParams.get("code") || "";
        const { results } = await env.DB.prepare("SELECT * FROM auth_codes WHERE code = ? AND used = 0").bind(code).all();
        if (!results.length || results[0].expires_at < now()) return json({ error: "Invalid or expired code" }, 400, C);
        const email = results[0].email;
        await env.DB.prepare("UPDATE auth_codes SET used = 1 WHERE code = ?").bind(code).run();
        let userRow = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
        if (!userRow) { await env.DB.prepare("INSERT INTO users (email, name) VALUES (?, ?)").bind(email, email.split("@")[0]).run(); userRow = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first(); }
        const token = await createSession(env.DB, userRow.id);
        return json({ ok: true }, 200, { ...C, "Set-Cookie": `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}` });
      }
      if (path === "/api/auth/logout" && req.method === "POST") {
        const token = getCookie(req, COOKIE);
        if (token) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
        return json({ ok: true }, 200, { ...C, "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; Max-Age=0` });
      }
      if (path === "/api/me" && req.method === "GET") {
        if (!user) return json({ user: null }, 200, C);
        const admin = isAdmin(user, env);
        let myRatings = [], myUnlocks = [], myCommissions = [];
        if (admin) {
          myRatings = (await env.DB.prepare("SELECT poem_id, stars, review FROM ratings WHERE user_id = ?").bind(user.id).all()).results;
        } else {
          myRatings = (await env.DB.prepare("SELECT poem_id, stars, review FROM ratings WHERE user_id = ?").bind(user.id).all()).results;
          myUnlocks = (await env.DB.prepare("SELECT poem_id FROM premium_unlocks WHERE user_id = ? AND payment_ref NOT LIKE 'PENDING:%'").bind(user.id).all()).results.map((r) => r.poem_id);
          myCommissions = (await env.DB.prepare("SELECT * FROM commissions WHERE user_id = ? ORDER BY id DESC").bind(user.id).all()).results;
        }
        return json({ user: { ...user, admin }, myRatings, myUnlocks, myCommissions }, 200, C);
      }

      // ===== Public site settings (explicit allow-list; private settings stay private) =====
      if (path === "/api/site-settings" && req.method === "GET") {
        const { results } = await env.DB.prepare("SELECT key, value FROM settings WHERE key IN (?, ?, ?, ?)").bind("donate_link", "commission_price", "hero_text", "premium_link").all();
        return json({ settings: Object.fromEntries(results.map((r) => [r.key, r.value])) }, 200, C);
      }

      // ===== Public: poems =====
      if (path === "/api/poems" && req.method === "GET") {
        const q = url.searchParams;
        const wh = ["status = 'published'"], args = [];
        if (q.get("search")) { wh.push("(title LIKE ? OR excerpt LIKE ? OR body LIKE ? OR category LIKE ? OR moods LIKE ?)"); const s = "%" + q.get("search") + "%"; args.push(s, s, s, s, s); }
        if (q.get("category")) { wh.push("category = ?"); args.push(q.get("category")); }
        if (q.get("mood")) { wh.push("moods LIKE ?"); args.push('%"' + q.get("mood") + '"%'); }
        if (q.get("language")) { wh.push("language = ?"); args.push(q.get("language")); }
        if (q.get("has_audio") === "1") wh.push("length(audio_url) > 0");
        if (q.get("premium") === "1") wh.push("premium = 1");
        const sort = { newest: "published_at DESC", views: "views DESC", rating: "rating_avg DESC", comments: "comments_count DESC", loved: "likes_count DESC, rating_avg DESC, rating_count DESC" }[q.get("sort")] || "published_at DESC";
        const page = Math.max(1, parseInt(q.get("page")) || 1);
        const countQuery = env.DB.prepare(`SELECT COUNT(*) AS total FROM poems WHERE ${wh.join(" AND ")}`);
        const countRow = args.length ? await countQuery.bind(...args).first() : await countQuery.first();
        const total = countRow?.total || 0;
        const { results } = await env.DB.prepare(`SELECT * FROM poems WHERE ${wh.join(" AND ")} ORDER BY ${sort} LIMIT 24 OFFSET ?`).bind(...args, (page - 1) * 24).all();
        const unlocked = user ? (await env.DB.prepare("SELECT poem_id FROM premium_unlocks WHERE user_id = ? AND payment_ref NOT LIKE 'PENDING:%'").bind(user.id).all()).results.map((r) => r.poem_id) : [];
        return json({ poems: results.map((p) => poemPublic(p, user?.id, unlocked.includes(p.id), env)), total, page, page_size: 24 }, 200, C);
      }
      if (path === "/api/poems/featured" && req.method === "GET") {
        const p = await env.DB.prepare("SELECT * FROM poems WHERE status = 'published' AND featured = 1 ORDER BY published_at DESC LIMIT 1").first()
          || await env.DB.prepare("SELECT * FROM poems WHERE status = 'published' ORDER BY published_at DESC LIMIT 1").first();
        if (!p) return json({ poem: null }, 200, C);
        const unlocked = user ? (await env.DB.prepare("SELECT poem_id FROM premium_unlocks WHERE user_id = ? AND payment_ref NOT LIKE 'PENDING:%'").bind(user.id).all()).results.map((r) => r.poem_id) : [];
        return json({ poem: poemPublic(p, user?.id, unlocked.includes(p.id), env) }, 200, C);
      }
      if (path === "/api/poems/trending" && req.method === "GET") {
        const { results } = await env.DB.prepare(`SELECT p.* FROM poems p LEFT JOIN (
            SELECT poem_id, COUNT(*) AS week_views FROM analytics_events
            WHERE event = 'view' AND created_at >= datetime('now', '-7 days') GROUP BY poem_id
          ) v ON v.poem_id = p.id
          WHERE p.status = 'published' ORDER BY COALESCE(v.week_views, 0) DESC, p.rating_avg DESC, p.views DESC LIMIT 8`).all();
        return json({ poems: results.map((p) => poemPublic(p, user?.id, false, env)) }, 200, C);
      }
      if (path === "/api/poems/meta" && req.method === "GET") {
        const categories = (await env.DB.prepare("SELECT DISTINCT category FROM poems WHERE status = 'published' ORDER BY category").all()).results.map((r) => r.category);
        const rows = (await env.DB.prepare("SELECT moods FROM poems WHERE status = 'published'").all()).results;
        const moods = [...new Set(rows.flatMap((r) => JSON.parse(r.moods || "[]")))].sort();
        const languages = (await env.DB.prepare("SELECT DISTINCT language FROM poems WHERE status = 'published' ORDER BY language").all()).results.map((r) => r.language);
        return json({ categories, moods, languages }, 200, C);
      }
      const slugMatch = path.match(/^\/api\/poems\/([\w-]+)$/);
      if (slugMatch && req.method === "GET") {
        const p = await env.DB.prepare("SELECT * FROM poems WHERE (slug = ? OR id = ?) AND status = 'published'").bind(slugMatch[1], parseInt(slugMatch[1]) || 0).first();
        if (!p) return json({ error: "Poem not found" }, 404, C);
        let unlocked = !p.premium, paymentPending = false;
        let myRating = null, liked = false;
        if (user) {
          const premiumRecord = await env.DB.prepare("SELECT payment_ref FROM premium_unlocks WHERE poem_id = ? AND user_id = ?").bind(p.id, user.id).first();
          unlocked = unlocked || !!(premiumRecord && !String(premiumRecord.payment_ref || "").startsWith("PENDING:"));
          paymentPending = !!(premiumRecord && String(premiumRecord.payment_ref || "").startsWith("PENDING:"));
          myRating = (await env.DB.prepare("SELECT stars, review FROM ratings WHERE poem_id = ? AND user_id = ?").bind(p.id, user.id).first()) || null;
          liked = !!(await env.DB.prepare("SELECT 1 AS x FROM likes WHERE poem_id = ? AND user_id = ?").bind(p.id, user.id).first());
        }
        const translation = (url.searchParams.get("lang") && url.searchParams.get("lang") !== p.language)
          ? await env.DB.prepare("SELECT lang, title, body FROM poem_translations WHERE poem_id = ? AND lang = ?").bind(p.id, url.searchParams.get("lang")).first() : null;
        return json({ poem: poemPublic(p, user?.id, unlocked, env), myRating, liked, translation, paymentPending }, 200, C);
      }
      if (path.match(/^\/api\/poems\/(\d+)\/view$/) && req.method === "POST") {
        const id = parseInt(path.match(/^\/api\/poems\/(\d+)\/view$/)[1]);
        const ip = req.headers.get("CF-Connecting-IP") || "0.0.0.0";
        const vh = await sha256(`${id}:${ip}:${new Date().toISOString().slice(0, 10)}:${env.SESSION_SECRET}`);
        const ins = await env.DB.prepare("INSERT OR IGNORE INTO views (poem_id, viewer_hash) VALUES (?,?)").bind(id, vh).run();
        let views = 0;
        if (ins.meta.changes > 0) {
          await env.DB.prepare("UPDATE poems SET views = views + 1 WHERE id = ?").bind(id).run();
          await env.DB.prepare("INSERT INTO analytics_events (poem_id, event) VALUES (?, 'view')").bind(id).run();
        }
        const row = await env.DB.prepare("SELECT views FROM poems WHERE id = ?").bind(id).first();
        views = row ? row.views : 0;
        return json({ ok: true, views }, 200, C);
      }

      // ===== Comments =====
      const cmMatch = path.match(/^\/api\/poems\/(\d+)\/comments$/);
      if (cmMatch && req.method === "GET") {
        const { results } = await env.DB.prepare("SELECT id, author_name, body, created_at FROM comments WHERE poem_id = ? AND status = 'approved' ORDER BY id DESC LIMIT 100").bind(parseInt(cmMatch[1])).all();
        return json({ comments: results }, 200, C);
      }
      if (cmMatch && req.method === "POST") {
        if (!user) return json({ error: "Sign in to comment" }, 401, C);
        if (!(await rateLimit(env, "cm:" + user.id, 10, 600))) return json({ error: "Slow down, poet's heart." }, 429, C);
        const { body } = await bodyOf(req);
        const clean = String(body || "").trim().slice(0, 2000);
        if (!clean) return json({ error: "Comment cannot be empty" }, 400, C);
        const name = user.name || user.email.split("@")[0];
        await env.DB.prepare("INSERT INTO comments (poem_id, user_id, author_name, body) VALUES (?,?,?,?)").bind(parseInt(cmMatch[1]), user.id, name, clean).run();
        await env.DB.prepare("UPDATE poems SET comments_count = comments_count + 1 WHERE id = ?").bind(parseInt(cmMatch[1])).run();
        return json({ ok: true }, 200, C);
      }
      if (path.match(/^\/api\/comments\/(\d+)$/) && req.method === "DELETE") {
        if (!isAdmin(user, env)) return json({ error: "Forbidden" }, 403, C);
        const id = parseInt(path.match(/^\/api\/comments\/(\d+)$/)[1]);
        const comment = await env.DB.prepare("SELECT poem_id FROM comments WHERE id = ?").bind(id).first();
        await env.DB.prepare("DELETE FROM comments WHERE id = ?").bind(id).run();
        if (comment) await env.DB.prepare("UPDATE poems SET comments_count = (SELECT COUNT(*) FROM comments WHERE poem_id = ? AND status = 'approved') WHERE id = ?").bind(comment.poem_id, comment.poem_id).run();
        return json({ ok: true }, 200, C);
      }

      // ===== Ratings & likes =====
      if (path.match(/^\/api\/poems\/(\d+)\/rate$/) && req.method === "POST") {
        if (!user) return json({ error: "Sign in to rate" }, 401, C);
        const id = parseInt(path.match(/^\/api\/poems\/(\d+)\/rate$/)[1]);
        const { stars, review } = await bodyOf(req);
        const s = Math.min(5, Math.max(1, parseInt(stars) || 0));
        if (!s) return json({ error: "Stars required" }, 400, C);
        await env.DB.prepare("INSERT INTO ratings (poem_id, user_id, stars, review) VALUES (?,?,?,?) ON CONFLICT(poem_id, user_id) DO UPDATE SET stars=excluded.stars, review=excluded.review")
          .bind(id, user.id, s, String(review || "").slice(0, 500)).run();
        const agg = await env.DB.prepare("SELECT AVG(stars) a, COUNT(*) c FROM ratings WHERE poem_id = ?").bind(id).first();
        await env.DB.prepare("UPDATE poems SET rating_avg = ?, rating_count = ? WHERE id = ?").bind(agg.a, agg.c, id).run();
        return json({ ok: true, rating_avg: agg.a, rating_count: agg.c }, 200, C);
      }
      if (path.match(/^\/api\/poems\/(\d+)\/like$/) && req.method === "POST") {
        if (!user) return json({ error: "Sign in to like" }, 401, C);
        const id = parseInt(path.match(/^\/api\/poems\/(\d+)\/like$/)[1]);
        const on = (await bodyOf(req)).on !== false;
        if (on) {
          await env.DB.prepare("INSERT OR IGNORE INTO likes (poem_id, user_id) VALUES (?,?)").bind(id, user.id).run();
        } else {
          await env.DB.prepare("DELETE FROM likes WHERE poem_id = ? AND user_id = ?").bind(id, user.id).run();
        }
        const agg = await env.DB.prepare("SELECT COUNT(*) c FROM likes WHERE poem_id = ?").bind(id).first();
        await env.DB.prepare("UPDATE poems SET likes_count = ? WHERE id = ?").bind(agg.c, id).run();
        return json({ ok: true, likes: agg.c, liked: on }, 200, C);
      }

      // ===== Newsletter =====
      if (path === "/api/newsletter" && req.method === "POST") {
        const { email } = await bodyOf(req);
        if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Valid email required" }, 400, C);
        if (!(await rateLimit(env, "nl:" + (req.headers.get("CF-Connecting-IP") || "x"), 8, 3600))) return json({ error: "Too many newsletter signups from this connection. Try again later." }, 429, C);
        await env.DB.prepare("INSERT OR IGNORE INTO newsletter (email) VALUES (?)").bind(email.toLowerCase()).run();
        return json({ ok: true }, 200, C);
      }

      // ===== Poem requests =====
      if (path === "/api/requests" && req.method === "POST") {
        const d = await bodyOf(req);
        if (!d.name || !d.email || !d.topic) return json({ error: "Name, email and topic required" }, 400, C);
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(d.email))) return json({ error: "Enter a valid email address." }, 400, C);
        if (!(await rateLimit(env, "pr:" + (req.headers.get("CF-Connecting-IP") || "x"), 5, 3600))) return json({ error: "Too many requests" }, 429, C);
        await env.DB.prepare("INSERT INTO poem_requests (name, email, topic, occasion, mood, dedication, message) VALUES (?,?,?,?,?,?,?)")
          .bind(String(d.name).slice(0, 100), String(d.email).slice(0, 120), String(d.topic).slice(0, 200), String(d.occasion || "").slice(0, 120), String(d.mood || "").slice(0, 60), String(d.dedication || "").slice(0, 200), String(d.message || "").slice(0, 2000)).run();
        return json({ ok: true }, 200, C);
      }

      // ===== Testimonials / guestbook =====
      if (path === "/api/testimonials" && req.method === "GET") {
        const { results } = await env.DB.prepare("SELECT name, message, created_at FROM testimonials WHERE status = 'approved' ORDER BY id DESC LIMIT 50").all();
        return json({ testimonials: results }, 200, C);
      }
      if (path === "/api/testimonials" && req.method === "POST") {
        const d = await bodyOf(req);
        if (!d.name || !d.message) return json({ error: "Name and message required" }, 400, C);
        if (!(await rateLimit(env, "testi:" + (req.headers.get("CF-Connecting-IP") || "x"), 3, 3600))) return json({ error: "Too many guestbook submissions. Try again later." }, 429, C);
        await env.DB.prepare("INSERT INTO testimonials (name, message) VALUES (?,?)").bind(String(d.name).slice(0, 100), String(d.message).slice(0, 1000)).run();
        return json({ ok: true, pending: true }, 200, C);
      }

      // ===== Commissions =====
      if (path === "/api/commissions" && req.method === "GET") {
        const { results } = await env.DB.prepare("SELECT id, occasion, details, budget, deadline, status, delivery_text, created_at FROM commissions WHERE user_id = ? ORDER BY id DESC").bind(user ? user.id : -1).all();
        return json({ commissions: user ? results : [] }, 200, C);
      }
      if (path === "/api/commissions" && req.method === "POST") {
        if (!user) return json({ error: "Sign in to request a commission" }, 401, C);
        const d = await bodyOf(req);
        if (!d.occasion || !d.details) return json({ error: "Occasion and details required" }, 400, C);
        await env.DB.prepare("INSERT INTO commissions (user_id, email, occasion, details, budget, deadline) VALUES (?,?,?,?,?,?)")
          .bind(user.id, user.email, String(d.occasion).slice(0, 150), String(d.details).slice(0, 3000), String(d.budget || "").slice(0, 60), String(d.deadline || "").slice(0, 40)).run();
        return json({ ok: true }, 200, C);
      }

      // ===== Premium unlock =====
      if (path === "/api/premium" && req.method === "GET") {
        const { results } = await env.DB.prepare("SELECT * FROM poems WHERE premium = 1 AND status = 'published' ORDER BY published_at DESC").all();
        const unlocked = user ? (await env.DB.prepare("SELECT poem_id FROM premium_unlocks WHERE user_id = ? AND payment_ref NOT LIKE 'PENDING:%'").bind(user.id).all()).results.map((r) => r.poem_id) : [];
        return json({ poems: results.map((p) => poemPublic(p, user?.id, unlocked.includes(p.id), env)) }, 200, C);
      }
      if (path.match(/^\/api\/premium\/(\d+)\/unlock$/) && req.method === "POST") {
        if (!user) return json({ error: "Sign in first" }, 401, C);
        const id = parseInt(path.match(/^\/api\/premium\/(\d+)\/unlock$/)[1]);
        const poem = await env.DB.prepare("SELECT id FROM poems WHERE id = ? AND premium = 1 AND status = 'published'").bind(id).first();
        if (!poem) return json({ error: "Premium poem not found" }, 404, C);
        const { payment_ref } = await bodyOf(req);
        const reference = String(payment_ref || "").trim().slice(0, 80);
        if (!reference) return json({ error: "Enter the payment reference before submitting." }, 400, C);
        const existing = await env.DB.prepare("SELECT payment_ref FROM premium_unlocks WHERE poem_id = ? AND user_id = ?").bind(id, user.id).first();
        if (existing && !String(existing.payment_ref || "").startsWith("PENDING:")) return json({ ok: true, unlocked: true }, 200, C);
        if (existing) await env.DB.prepare("UPDATE premium_unlocks SET payment_ref = ? WHERE poem_id = ? AND user_id = ? AND payment_ref LIKE 'PENDING:%'").bind("PENDING:" + reference, id, user.id).run();
        else await env.DB.prepare("INSERT INTO premium_unlocks (poem_id, user_id, payment_ref) VALUES (?,?,?)").bind(id, user.id, "PENDING:" + reference).run();
        return json({ ok: true, pending: true }, 200, C);
      }

      // ================= ADMIN =================
      if (path.startsWith("/api/admin")) {
        if (!isAdmin(user, env)) return json({ error: "Forbidden - admin only" }, 403, C);

        if (path === "/api/admin/premium-claims" && req.method === "GET") {
          const { results } = await env.DB.prepare(`SELECT pu.id, pu.poem_id, p.title AS poem_title, p.slug, u.email, substr(pu.payment_ref, 9) AS payment_ref, pu.created_at
            FROM premium_unlocks pu JOIN poems p ON p.id = pu.poem_id JOIN users u ON u.id = pu.user_id
            WHERE pu.payment_ref LIKE 'PENDING:%' ORDER BY pu.id DESC`).all();
          return json({ claims: results }, 200, C);
        }
        const premiumClaim = path.match(/^\/api\/admin\/premium-claims\/(\d+)$/);
        if (premiumClaim && req.method === "PATCH") {
          await env.DB.prepare("UPDATE premium_unlocks SET payment_ref = substr(payment_ref, 9) WHERE id = ? AND payment_ref LIKE 'PENDING:%'").bind(parseInt(premiumClaim[1])).run();
          return json({ ok: true }, 200, C);
        }
        if (premiumClaim && req.method === "DELETE") {
          await env.DB.prepare("DELETE FROM premium_unlocks WHERE id = ? AND payment_ref LIKE 'PENDING:%'").bind(parseInt(premiumClaim[1])).run();
          return json({ ok: true }, 200, C);
        }
        if (path === "/api/admin/stats" && req.method === "GET") {
          const c = async (sql) => (await env.DB.prepare(sql).first())?.c ?? 0;
          return json({
            poems: await c("SELECT COUNT(*) c FROM poems"), published: await c("SELECT COUNT(*) c FROM poems WHERE status='published'"),
            views: (await env.DB.prepare("SELECT SUM(views) s FROM poems").first())?.s || 0,
            users: await c("SELECT COUNT(*) c FROM users"), comments: await c("SELECT COUNT(*) c FROM comments"),
            ratings: await c("SELECT COUNT(*) c FROM ratings"), likes: await c("SELECT COUNT(*) c FROM likes"),
            subscribers: await c("SELECT COUNT(*) c FROM newsletter"), requests: await c("SELECT COUNT(*) c FROM poem_requests"),
            commissions: await c("SELECT COUNT(*) c FROM commissions"), testimonials: await c("SELECT COUNT(*) c FROM testimonials"),
            premium: await c("SELECT COUNT(*) c FROM poems WHERE premium=1"),
          }, 200, C);
        }
        if (path === "/api/admin/poems" && req.method === "GET") {
          const { results } = await env.DB.prepare("SELECT * FROM poems ORDER BY id DESC LIMIT 200").all();
          return json({ poems: results.map((p) => ({ ...p, cover_url: mediaPublicUrl(p.cover_url, env), audio_url: mediaPublicUrl(p.audio_url, env), moods: JSON.parse(p.moods || "[]") })) }, 200, C);
        }
        if (path === "/api/admin/poems" && req.method === "POST") {
          const d = await bodyOf(req);
          const title = String(d.title || "").trim(), body = String(d.body || "").trim();
          const status = ["draft", "scheduled", "published", "archived"].includes(d.status) ? d.status : "draft";
          if (!title || !body) return json({ error: "A title and poem body are required." }, 400, C);
          if (status === "scheduled" && !d.published_at) return json({ error: "Choose a publish date for scheduled poems." }, 400, C);
          const slug = (d.slug || title || "poem-" + uuid().slice(0, 6)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "poem-" + uuid().slice(0, 6);
          const readSec = Math.max(15, Math.round(body.split(/\s+/).length / 2.5));
          const pub = status === "published" ? (d.published_at || now()) : (status === "scheduled" ? d.published_at : null);
          const r = await env.DB.prepare(`INSERT INTO poems (slug, title, excerpt, body, category, moods, language, cover_url, audio_url, audio_duration, status, featured, premium, price_cents, read_seconds, published_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(slug) DO NOTHING`)
            .bind(slug, title.slice(0, 200), String(d.excerpt || "").slice(0, 400), body, String(d.category || "General"), JSON.stringify(Array.isArray(d.moods) ? d.moods : []), String(d.language || "en"),
              String(d.cover_url || ""), String(d.audio_url || ""), parseInt(d.audio_duration) || 0, status, d.featured ? 1 : 0, d.premium ? 1 : 0, parseInt(d.price_cents) || 0, readSec, pub).run();
          if (!r.meta.changes) return json({ error: "Slug already exists" }, 409, C);
          return json({ ok: true, slug }, 200, C);
        }
        const admPoem = path.match(/^\/api\/admin\/poems\/(\d+)$/);
        if (admPoem && req.method === "PUT") {
          const d = await bodyOf(req);
          const title = String(d.title || "").trim(), body = String(d.body || "").trim();
          const status = ["draft", "scheduled", "published", "archived"].includes(d.status) ? d.status : "draft";
          if (!title || !body) return json({ error: "A title and poem body are required." }, 400, C);
          if (status === "scheduled" && !d.published_at) return json({ error: "Choose a publish date for scheduled poems." }, 400, C);
          const slug = (d.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "poem-" + uuid().slice(0, 6);
          const readSec = body ? Math.max(15, Math.round(body.split(/\s+/).length / 2.5)) : undefined;
          const existing = await env.DB.prepare("SELECT status, published_at FROM poems WHERE id = ?").bind(parseInt(admPoem[1])).first();
          if (!existing) return json({ error: "Poem not found." }, 404, C);
          const duplicate = await env.DB.prepare("SELECT id FROM poems WHERE slug = ? AND id <> ?").bind(slug, parseInt(admPoem[1])).first();
          if (duplicate) return json({ error: "That poem URL is already in use." }, 409, C);
          const pub = status === "published" ? (existing.published_at || now()) : (status === "scheduled" ? d.published_at : null);
          await env.DB.prepare(`UPDATE poems SET slug=?, title=?, excerpt=?, body=?, category=?, moods=?, language=?, cover_url=COALESCE(?,cover_url), audio_url=COALESCE(?,audio_url), updated_at=?, audio_duration=COALESCE(?,audio_duration), status=?, featured=?, premium=?, price_cents=?, read_seconds=COALESCE(?,read_seconds), published_at=? WHERE id=?`)
            .bind(slug, title.slice(0, 200), String(d.excerpt || "").slice(0, 400), body, String(d.category || "General"), JSON.stringify(Array.isArray(d.moods) ? d.moods : []), String(d.language || "en"),
              d.cover_url || null, d.audio_url || null, now(), d.audio_duration != null ? parseInt(d.audio_duration) : null, status, d.featured ? 1 : 0, d.premium ? 1 : 0,
              parseInt(d.price_cents) || 0, readSec || null, pub, parseInt(admPoem[1])).run();
          return json({ ok: true }, 200, C);
        }
        if (admPoem && req.method === "DELETE") {
          await env.DB.prepare("DELETE FROM poems WHERE id = ?").bind(parseInt(admPoem[1])).run();
          return json({ ok: true }, 200, C);
        }
        if (path === "/api/admin/upload-media" && req.method === "POST") {
          let form;
          try { form = await req.formData(); } catch { return json({ error: "Could not read the uploaded file form." }, 400, C); }
          const file = form.get("file");
          const kind = form.get("kind") === "audio" ? "audio" : "covers";
          if (!file || typeof file.arrayBuffer !== "function") return json({ error: "Choose a file to upload." }, 400, C);
          const contentType = String(file.type || "").toLowerCase();
          const allowed = kind === "audio"
            ? ["audio/mpeg", "audio/mp4", "audio/aac", "audio/wav", "audio/ogg", "audio/webm"]
            : ["image/jpeg", "image/png", "image/webp"];
          if (!allowed.includes(contentType)) return json({ error: "Unsupported media type." }, 400, C);
          const maxBytes = kind === "audio" ? 25 * 1024 * 1024 : 5 * 1024 * 1024;
          if (file.size > maxBytes) return json({ error: kind === "audio" ? "Audio files must be 25 MB or smaller." : "Cover images must be 5 MB or smaller." }, 413, C);
          if (!env.FILEBASE_KEY || !env.FILEBASE_SECRET) return json({ error: "Media storage is not configured yet. Add the Filebase credentials to the Worker secrets." }, 503, C);
          const ext = String(file.name || "file").split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
          const key = `${kind}/${uuid()}.${ext}`;
          try {
            const signed = await presignPut(env, key, contentType);
            const upload = await fetch(signed, { method: "PUT", headers: { "Content-Type": contentType }, body: await file.arrayBuffer() });
            if (!upload.ok) {
              const detail = (await upload.text()).slice(0, 240);
              return json({ error: "FILEBASE ERROR: Filebase rejected the server-side upload (HTTP " + upload.status + "). " + detail }, 502, C);
            }
          } catch (err) {
            return json({ error: "FILEBASE ERROR: The server could not complete the upload to Filebase. " + err.message }, 502, C);
          }
          const stableUrl = "/api/media/" + key.split("/").map(encodeURIComponent).join("/");
          return json({ ok: true, key, public_url: stableUrl }, 200, C);
        }
        if (path === "/api/admin/comments" && req.method === "GET") {
          const { results } = await env.DB.prepare("SELECT * FROM comments ORDER BY id DESC LIMIT 200").all();
          return json({ comments: results }, 200, C);
        }
        if (path.match(/^\/api\/admin\/comments\/(\d+)$/) && req.method === "PATCH") {
          const { status } = await bodyOf(req);
          const id = parseInt(path.match(/^\/api\/admin\/comments\/(\d+)$/)[1]);
          const comment = await env.DB.prepare("SELECT poem_id FROM comments WHERE id = ?").bind(id).first();
          await env.DB.prepare("UPDATE comments SET status = ? WHERE id = ?").bind(status === "pending" ? "pending" : "approved", id).run();
          if (comment) await env.DB.prepare("UPDATE poems SET comments_count = (SELECT COUNT(*) FROM comments WHERE poem_id = ? AND status = 'approved') WHERE id = ?").bind(comment.poem_id, comment.poem_id).run();
          return json({ ok: true }, 200, C);
        }
        if (path === "/api/admin/requests" && req.method === "GET") {
          const { results } = await env.DB.prepare("SELECT * FROM poem_requests ORDER BY id DESC LIMIT 200").all();
          return json({ requests: results }, 200, C);
        }
        if (path.match(/^\/api\/admin\/requests\/(\d+)$/) && req.method === "PATCH") {
          const { status } = await bodyOf(req);
          if (!["new", "in-progress", "done", "archived"].includes(status)) return json({ error: "Invalid request status." }, 400, C);
          await env.DB.prepare("UPDATE poem_requests SET status = ? WHERE id = ?").bind(status, parseInt(path.match(/^\/api\/admin\/requests\/(\d+)$/)[1])).run();
          return json({ ok: true }, 200, C);
        }
        if (path === "/api/admin/commissions" && req.method === "GET") {
          const { results } = await env.DB.prepare("SELECT * FROM commissions ORDER BY id DESC LIMIT 200").all();
          return json({ commissions: results }, 200, C);
        }
        const admComm = path.match(/^\/api\/admin\/commissions\/(\d+)$/);
        if (admComm && req.method === "PATCH") {
          const d = await bodyOf(req);
          if (!["new", "in-progress", "delivered", "paid"].includes(d.status)) return json({ error: "Invalid commission status." }, 400, C);
          await env.DB.prepare("UPDATE commissions SET status = ?, delivery_text = COALESCE(?, delivery_text), payment_ref = COALESCE(?, payment_ref) WHERE id = ?")
            .bind(d.status, d.delivery_text ?? null, d.payment_ref ?? null, parseInt(admComm[1])).run();
          return json({ ok: true }, 200, C);
        }
        if (path === "/api/admin/testimonials" && req.method === "GET") {
          const { results } = await env.DB.prepare("SELECT * FROM testimonials ORDER BY id DESC LIMIT 200").all();
          return json({ testimonials: results }, 200, C);
        }
        if (path.match(/^\/api\/admin\/testimonials\/(\d+)$/) && req.method === "PATCH") {
          const { status } = await bodyOf(req);
          await env.DB.prepare("UPDATE testimonials SET status = ? WHERE id = ?").bind(status === "approved" ? "approved" : "rejected", parseInt(path.match(/^\/api\/admin\/testimonials\/(\d+)$/)[1])).run();
          return json({ ok: true }, 200, C);
        }
        if (path === "/api/admin/subscribers" && req.method === "GET") {
          const { results } = await env.DB.prepare("SELECT email, created_at FROM newsletter ORDER BY id DESC").all();
          return json({ subscribers: results }, 200, C);
        }
        if (path === "/api/admin/settings" && req.method === "GET") {
          const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
          return json({ settings: Object.fromEntries(results.map((r) => [r.key, r.value])) }, 200, C);
        }
        if (path === "/api/admin/settings" && req.method === "PUT") {
          const d = await bodyOf(req);
          for (const [k, v] of Object.entries(d)) await env.DB.prepare("INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(k).slice(0, 60), String(v).slice(0, 2000)).run();
          return json({ ok: true }, 200, C);
        }
        if (path === "/api/admin/backup" && req.method === "GET") {
          const tables = ["poems", "poem_translations", "users", "comments", "ratings", "likes", "views", "poem_requests", "commissions", "premium_unlocks", "newsletter", "testimonials", "settings", "analytics_events"];
          const dump = { exported_at: now(), tables: {} };
          for (const t of tables) dump.tables[t] = (await env.DB.prepare("SELECT * FROM " + t).all()).results;
          return json(dump, 200, C);
        }
        return json({ error: "Not found" }, 404, C);
      }

      return json({ error: "Not found" }, 404, C);
    } catch (e) {
      return json({ error: "Server error: " + e.message }, 500, C);
    }
  },

  // Publish scheduled poems every five minutes; back up persistent data once daily.
  async scheduled(event, env) {
    try {
      const stamp = now();
      await env.DB.prepare("UPDATE poems SET status = 'published', published_at = COALESCE(published_at, ?), updated_at = ? WHERE status = 'scheduled' AND published_at IS NOT NULL AND published_at <= ?")
        .bind(stamp, stamp, stamp).run();

      if (event.cron !== "0 2 * * *") return;
      // Sessions and one-time auth codes are intentionally excluded from backups.
      const tables = ["poems", "poem_translations", "users", "comments", "ratings", "likes", "views", "poem_requests", "commissions", "premium_unlocks", "newsletter", "testimonials", "settings", "analytics_events"];
      const dump = { exported_at: stamp, tables: {} };
      for (const table of tables) dump.tables[table] = (await env.DB.prepare("SELECT * FROM " + table).all()).results;
      await putObject(env, `backups/d1-${new Date().toISOString().slice(0, 10)}.json.enc`, JSON.stringify(dump));
    } catch (e) { console.error("scheduled task failed", e); }
  },
};
