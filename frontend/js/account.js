document.addEventListener("DOMContentLoaded", async () => {
  let me;
  try { me = await api("/api/me"); } catch { me = { user: null }; }
  if (!me.user) { location.href = "auth.html"; return; }
  qs("#ac-name").textContent = me.user.name || me.user.email;
  qs("#ac-email").textContent = me.user.email;
  const byId = (id) => (me.myRatings || []).find((r) => r.poem_id === id);
  const { poems } = await api("/api/poems").catch(() => ({ poems: [] }));
  const mine = poems.filter((p) => byId(p.id) || (me.myUnlocks || []).includes(p.id));
  qs("#ac-list").innerHTML = mine.length ? mine.map((p) => {
    const r = byId(p.id);
    return `<article class="card"><div class="card-body">
      <div class="badges">${r ? `<span class="badge solid">★ ${r.stars}/5</span>` : ""}${(me.myUnlocks || []).includes(p.id) ? `<span class="badge solid">✦ Unlocked</span>` : ""}</div>
      <h3 class="card-title"><a href="poem.html?slug=${encodeURIComponent(p.slug)}">${esc(p.title)}</a></h3>
      ${r && r.review ? `<p class="card-ex">“${esc(r.review)}”</p>` : ""}
    </div></article>`;
  }).join("") : `<p class="mut center" style="grid-column:1/-1">Your rated and premium poems will appear here.</p>`;
  const comms = (me.myCommissions || []).filter((c) => c.user_id === me.user.id);
  qs("#ac-comm").innerHTML = comms.length ? `<div class="admin-table-wrap"><table><tr><th>Occasion</th><th>Status</th><th>Placed</th></tr>${comms.map((c) => `<tr><td>${esc(c.occasion)}</td><td><span class="badge">${esc(c.status)}</span></td><td>${timeAgo(c.created_at)}</td></tr>`).join("")}</table></div>` : `<p class="mut center">No commissions yet — order a personalized poem on the <a class="gold" href="commissions.html">commissions page</a>.</p>`;
  qs("#logout").onclick = async () => { await api("/api/auth/logout", { method: "POST" }); location.href = "index.html"; };
});
