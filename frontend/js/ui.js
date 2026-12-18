// ---------- shared UI helpers ----------
function toast(msg) {
  let t = qs(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.textContent = msg;
  requestAnimationFrame(() => t.classList.add("show"));
  setTimeout(() => t.classList.remove("show"), 3200);
}
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function starHTML(avg, count) {
  const full = Math.round(avg || 0);
  let s = "";
  for (let i = 1; i <= 5; i++) s += `<span class="${i <= full ? "" : "off"}">★</span>`;
  return `<span class="stars" title="${(avg || 0).toFixed(1)} / 5${count != null ? " - " + count + " ratings" : ""}">${s}</span>`;
}
function timeAgo(t) {
  const d = new Date((t || "").replace(" ", "T") + "Z");
  const s = Math.max(1, (Date.now() - d.getTime()) / 1000);
  if (s < 3600) return Math.floor(s / 60) + "m ago";
  if (s < 86400) return Math.floor(s / 3600) + "h ago";
  if (s < 2592000) return Math.floor(s / 86400) + "d ago";
  return d.toLocaleDateString();
}
function fmtTime(sec) {
  sec = Math.floor(sec || 0);
  return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
}
function metaRow(p) {
  return `<div class="meta-row">
    <span class="ic">👁 ${p.views}</span>
    <span class="ic">♡ ${p.likes_count}</span>
    <span class="ic">💬 ${p.comments_count}</span>
    ${starHTML(p.rating_avg, p.rating_count)}
    <span class="ic">◷ ${Math.max(1, Math.round((p.read_seconds || 60) / 60))} min read</span>
    ${p.audio_url ? `<span class="ic">♪ instrumental</span>` : ""}
  </div>`;
}
function cardHTML(p) {
  return `<article class="card">
    <a class="card-cover" href="poem.html?slug=${encodeURIComponent(p.slug)}">
      ${p.cover_url ? `<img src="${esc(p.cover_url)}" alt="" loading="lazy">` : `<span class="glyph">"</span>`}
      ${p.premium && p.locked ? `<span class="card-lock">✦ PREMIUM</span>` : ""}
    </a>
    <div class="card-body">
      <div class="badges"><span class="badge">${esc(p.category)}</span>${(p.moods || []).slice(0, 2).map((m) => `<span class="badge">${esc(m)}</span>`).join("")}</div>
      <h3 class="card-title"><a href="poem.html?slug=${encodeURIComponent(p.slug)}">${esc(p.title)}</a></h3>
      <p class="card-ex">${esc(p.excerpt || (p.body || "").slice(0, 120))}…</p>
      <div class="card-meta"><span>👁 ${p.views}</span><span>♡ ${p.likes_count}</span>${starHTML(p.rating_avg, p.rating_count)}</div>
    </div>
  </article>`;
}
async function sharePoem(title, slug) {
  const url = `${SITE_URL}/poem.html?slug=${encodeURIComponent(slug)}`;
  const text = `"${title}" — a poem on ${SITE_NAME} ✨`;
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch {} }
  const wa = `https://wa.me/?text=${encodeURIComponent(text + " " + url)}`;
  window.open(wa, "_blank", "noopener,noreferrer");
}
function shareRow(slug, title) {
  const url = `${SITE_URL}/poem.html?slug=${encodeURIComponent(slug)}`;
  const enc = encodeURIComponent;
  return `<div class="btn-row" style="justify-content:center">
    <a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/?text=${enc('"' + title + '" — ' + SITE_NAME + " " + url)}">WhatsApp</a>
    <a class="btn btn-ghost" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${enc('"' + title + '" — ' + SITE_NAME)}&url=${enc(url)}">X</a>
    <a class="btn btn-ghost" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${enc(url)}">Facebook</a>
    <a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://t.me/share/url?url=${enc(url)}&text=${enc(title + " — " + SITE_NAME)}">Telegram</a>
    <a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}">LinkedIn</a>
    <a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://www.reddit.com/submit?url=${enc(url)}&title=${enc(title + " — " + SITE_NAME)}">Reddit</a>
    <a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://www.tumblr.com/widgets/share/tool?canonicalUrl=${enc(url)}&title=${enc(title)}&caption=${enc(SITE_NAME)}">Tumblr</a>
    <a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://bsky.app/intent/compose?text=${enc(text + " " + url)}">Bluesky</a>
    <a class="btn btn-ghost" href="mailto:?subject=${enc(title + " — " + SITE_NAME)}&body=${enc(text + " " + url)}">Email</a>
    <button class="btn btn-ghost" type="button" onclick="navigator.clipboard.writeText('${url}').then(()=>toast('Link copied')).catch(()=>toast('Copy unavailable — use your browser share option'))">Copy link</button>
  </div>`;
}
// nav + theme
document.addEventListener("DOMContentLoaded", () => {
  const saved = localStorage.getItem("jj-theme") || "dark";
  if (saved !== "dark") document.body.classList.add("theme-" + saved);
  const b = qs(".burger");
  if (b) b.onclick = () => qs(".nav-links").classList.toggle("open");
  const pg = location.pathname.split("/").pop() || "index.html";
  qsa(".nav-links a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === pg));
  const meA = qs("#nav-auth");
  if (meA) api("/api/me").then(({ user }) => {
    meA.textContent = user ? (user.admin ? "Studio" : "Account") : "Sign in";
    meA.href = user ? (user.admin ? "admin.html" : "account.html") : "auth.html";
  }).catch(() => {});
});
function setTheme(t) {
  document.body.classList.remove("theme-light", "theme-sepia");
  if (t !== "dark") document.body.classList.add("theme-" + t);
  localStorage.setItem("jj-theme", t);
}
