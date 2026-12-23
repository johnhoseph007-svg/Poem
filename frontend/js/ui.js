// ---------- shared UI helpers ----------
function formatKES(amount) {
  const value = Number(amount);
  return "KSh " + (Number.isFinite(value) ? value : 0).toLocaleString("en-KE", { maximumFractionDigits: 2 });
}
let jjToastTimer = null;
function toast(msg, type) {
  let t = qs(".toast");
  if (!t) {
    t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    t.setAttribute("aria-live", "polite");
    t.setAttribute("aria-atomic", "true");
    document.body.appendChild(t);
  }
  const message = String(msg ?? "").trim();
  const tone = type || (/\b(error|failed|could not|unable|unavailable)\b/i.test(message) ? "error" : "success");
  t.textContent = message;
  t.classList.toggle("toast-error", tone === "error");
  t.classList.remove("show");
  if (jjToastTimer) clearTimeout(jjToastTimer);
  requestAnimationFrame(() => t.classList.add("show"));
  jjToastTimer = setTimeout(() => t.classList.remove("show"), 4000);
}
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function starHTML(avg, count) {
  const full = Math.round(avg || 0); let s = "";
  for (let i = 1; i <= 5; i++) s += `<span class="${i <= full ? "" : "off"}">★</span>`;
  return `<span class="stars" title="${(avg || 0).toFixed(1)} / 5${count != null ? " - " + count + " ratings" : ""}">${s}</span>`;
}
function timeAgo(t) {
  const d = new Date((t || "").replace(" ", "T") + "Z"), s = Math.max(1, (Date.now() - d.getTime()) / 1000);
  if (s < 3600) return Math.floor(s / 60) + "m ago"; if (s < 86400) return Math.floor(s / 3600) + "h ago";
  if (s < 2592000) return Math.floor(s / 86400) + "d ago"; return d.toLocaleDateString();
}
function fmtTime(sec) { sec = Math.floor(sec || 0); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }
function metaRow(p) { return `<div class="meta-row"><span class="ic">👁 ${p.views}</span><span class="ic">♡ ${p.likes_count}</span><span class="ic">💬 ${p.comments_count}</span>${starHTML(p.rating_avg, p.rating_count)}<span class="ic">◷ ${Math.max(1, Math.round((p.read_seconds || 60) / 60))} min read</span>${p.audio_url ? '<span class="ic">♪ instrumental</span>' : ""}</div>`; }
function cardHTML(p) {
  return `<article class="card"><a class="card-cover" href="poem.html?slug=${encodeURIComponent(p.slug)}">${p.cover_url ? `<img src="${esc(p.cover_url)}" alt="" loading="lazy">` : '<span class="glyph">"</span>'}${p.premium && p.locked ? '<span class="card-lock">✦ PREMIUM</span>' : ""}</a><div class="card-body"><div class="badges"><span class="badge">${esc(p.category)}</span>${(p.moods || []).slice(0, 2).map(m => `<span class="badge">${esc(m)}</span>`).join("")}</div><h3 class="card-title"><a href="poem.html?slug=${encodeURIComponent(p.slug)}">${esc(p.title)}</a></h3><p class="card-ex">${esc(p.excerpt || (p.body || "").slice(0, 120))}…</p><div class="card-meta"><span>👁 ${p.views}</span><span>♡ ${p.likes_count}</span>${starHTML(p.rating_avg, p.rating_count)}</div></div></article>`;
}
function jjReadList(key) { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; } }
function jjWriteList(key, list) { localStorage.setItem(key, JSON.stringify([...new Set(list)].slice(0, 100))); }
function jjSavePoem(slug) { const list = jjReadList("jj-library-saved"); jjWriteList("jj-library-saved", list.includes(slug) ? list.filter(x => x !== slug) : [slug, ...list]); return jjReadList("jj-library-saved").includes(slug); }
function jjTrackRead(slug) {
  jjWriteList("jj-library-history", [slug, ...jjReadList("jj-library-history").filter(x => x !== slug)]);
  const stats = JSON.parse(localStorage.getItem("jj-reading-stats") || '{"reads":0,"seconds":0,"last":null}');
  const today = new Date().toISOString().slice(0, 10);
  if (stats.last !== slug + ":" + today) stats.reads += 1;
  stats.last = slug + ":" + today; localStorage.setItem("jj-reading-stats", JSON.stringify(stats));
}
async function sharePoem(title, slug) {
  const url = `${SITE_URL}/poem.html?slug=${encodeURIComponent(slug)}`, text = `"${title}" — a poem on ${SITE_NAME} ✨`;
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch {} }
  window.open(`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`, "_blank", "noopener,noreferrer");
}
function shareRow(slug, title) {
  const url = `${SITE_URL}/poem.html?slug=${encodeURIComponent(slug)}`, enc = encodeURIComponent, text = `"${title}" — a poem on ${SITE_NAME} ✨`;
  return `<div class="btn-row" style="justify-content:center"><a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/?text=${enc(text + " " + url)}">WhatsApp</a><a class="btn btn-ghost" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}">X</a><a class="btn btn-ghost" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${enc(url)}">Facebook</a><a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://t.me/share/url?url=${enc(url)}&text=${enc(title + " — " + SITE_NAME)}">Telegram</a><a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}">LinkedIn</a><a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://www.reddit.com/submit?url=${enc(url)}&title=${enc(title)}">Reddit</a><a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://www.tumblr.com/widgets/share/tool?canonicalUrl=${enc(url)}&title=${enc(title)}">Tumblr</a><a class="btn btn-ghost" target="_blank" rel="noopener noreferrer" href="https://bsky.app/intent/compose?text=${enc(text + " " + url)}">Bluesky</a><a class="btn btn-ghost" href="mailto:?subject=${enc(title)}&body=${enc(text + " " + url)}">Email</a><button class="btn btn-ghost" type="button" onclick="navigator.clipboard.writeText('${url}').then(()=>toast('Link copied')).catch(()=>toast('Copy unavailable'))">Copy link</button></div>`;
}
let jjInstallPrompt = null;
window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); jjInstallPrompt = event; const nav = document.querySelector(".nav-links"); if (nav && !document.querySelector("#jj-install-app")) { const link = document.createElement("button"); link.id = "jj-install-app"; link.className = "tool"; link.type = "button"; link.textContent = "Install app"; link.onclick = async () => { if (!jjInstallPrompt) return; jjInstallPrompt.prompt(); await jjInstallPrompt.userChoice; jjInstallPrompt = null; link.remove(); }; nav.appendChild(link); } });
document.addEventListener("DOMContentLoaded", () => {
  const saved = localStorage.getItem("jj-theme") || "dark"; if (saved !== "dark") document.body.classList.add("theme-" + saved);
  const manifestLink = document.createElement('link'); manifestLink.rel = 'manifest'; manifestLink.href = 'manifest.webmanifest'; if (!document.querySelector('link[rel=manifest]')) document.head.appendChild(manifestLink);
  // Mobile navigation: bind defensively on every page and keep its state accessible.
  const burger = document.querySelector(".burger");
  const navLinks = document.querySelector(".nav-links");
  if (burger && navLinks) {
    burger.type = "button";
    burger.setAttribute("aria-label", "Open navigation menu");
    burger.setAttribute("aria-expanded", "false");
    const closeMenu = () => {
      navLinks.classList.remove("open");
      burger.setAttribute("aria-expanded", "false");
      burger.setAttribute("aria-label", "Open navigation menu");
    };
    burger.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const isOpen = navLinks.classList.toggle("open");
      burger.setAttribute("aria-expanded", String(isOpen));
      burger.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
    });
    navLinks.addEventListener("click", (event) => {
      if (event.target.closest("a")) closeMenu();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    document.addEventListener("click", (event) => {
      if (!navLinks.contains(event.target) && !burger.contains(event.target)) closeMenu();
    });
  }
  const pg = location.pathname.split("/").pop() || "index.html";
  qsa(".nav-links a").forEach(a => {
    const href = (a.getAttribute("href") || "").split("?")[0];
    const target = href === "/" ? "index.html" : href;
    const active = target === pg;
    a.classList.toggle("active", active);
    if (active) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  const nav = qs(".nav-links"); if (nav && !qs('[href="library.html"]', nav)) nav.insertAdjacentHTML("beforeend", '<a href="library.html">My Library</a>');
  const authLinks = [qs("#nav-auth"), qs("#home-auth")].filter(Boolean); if (authLinks.length) api("/api/me").then(({ user }) => { authLinks.forEach(link => { link.textContent = user ? (user.admin ? "Studio" : "Account") : "Sign in"; link.href = user ? (user.admin ? "admin.html" : "account.html") : "auth.html"; }); if (user && nav && !qs("#nav-logout", nav)) { const logout = document.createElement("a"); logout.id = "nav-logout"; logout.href = "#"; logout.textContent = "Sign out"; logout.addEventListener("click", async event => { event.preventDefault(); logout.textContent = "Signing out…"; logout.setAttribute("aria-disabled", "true"); try { await api("/api/auth/logout", { method: "POST" }); location.href = "/"; } catch (error) { logout.textContent = "Sign out"; logout.removeAttribute("aria-disabled"); toast(error.message || "Could not sign out. Please try again."); } }); nav.appendChild(logout); } }).catch(() => {});
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
});
function setTheme(t) { document.body.classList.remove("theme-light", "theme-sepia", "theme-contrast"); if (t !== "dark") document.body.classList.add("theme-" + t); localStorage.setItem("jj-theme", t); }
