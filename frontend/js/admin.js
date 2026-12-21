let ME = null, POEMS = [], EDIT_ID = null, UP = { cover_url: null, audio_url: null, audio_duration: null };
const TABS = [["dash", "Dashboard"], ["poems", "Poems"], ["editor", "＋ New Poem"], ["comments", "Comments"], ["requests", "Requests"], ["commissions", "Commissions"], ["testimonials", "Testimonials"], ["subscribers", "Subscribers"], ["premium", "Premium claims"], ["settings", "Settings"], ["backup", "Backup"]];
document.addEventListener("DOMContentLoaded", async () => {
  try { ME = await api("/api/me"); } catch { ME = { user: null }; }
  if (!ME.user || !ME.user.admin) {
    qs("#admin-root").innerHTML = `<div class="center" style="padding:150px 24px"><p class="h-serif" style="font-size:36px">The studio door is locked.</p><p class="mut mt">Sign in with the admin email to enter.</p><p class="mt"><a class="btn btn-gold" href="auth.html">Sign in</a></p></div>`;
    return;
  }
  qs("#admin-tabs").innerHTML = TABS.map(([k, l]) => `<button class="tool ${k === "dash" ? "on" : ""}" data-tab="${k}">${l}</button>`).join("");
  qsa("#admin-tabs .tool").forEach((b) => b.onclick = () => show(b.dataset.tab));
  bindEditor();
  show("dash");
});
function show(tab) {
  qsa("#admin-tabs .tool").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  qsa(".tab-pane").forEach((p) => p.style.display = "none");
  qs("#tab-" + tab).style.display = "";
  ({ dash, poems, editor, comments, requests, commissions, testimonials, subscribers, premium: premiumClaims, settings, backup })[tab]();
}
// ---------- dashboard ----------
async function dash() {
  const s = await api("/api/admin/stats");
  qs("#dash-stats").innerHTML = Object.entries({ Poems: s.poems, Published: s.published, "Total views": s.views, Readers: s.users, Comments: s.comments, Ratings: s.ratings, Likes: s.likes, Subscribers: s.subscribers, Requests: s.requests, Commissions: s.commissions, Premium: s.premium })
    .map(([l, n]) => `<div class="stat"><div class="n">${n}</div><div class="l">${l}</div></div>`).join("");
}
// ---------- poems ----------
async function poems() {
  POEMS = (await api("/api/admin/poems")).poems;
  qs("#poems-table").innerHTML = `<table><tr><th>Title</th><th>Category</th><th>Status</th><th>Views</th><th>Rating</th><th></th></tr>` + POEMS.map((p) => `
    <tr><td><a class="gold" href="poem.html?slug=${encodeURIComponent(p.slug)}" target="_blank">${esc(p.title)}</a>${p.featured ? " ★" : ""}${p.premium ? " ✦" : ""}<br><span class="mut2" style="font-size:11px">/${esc(p.slug)}</span></td>
    <td>${esc(p.category)}</td><td><span class="badge">${esc(p.status)}</span></td><td>${p.views}</td><td>${(p.rating_avg || 0).toFixed(1)} (${p.rating_count})</td>
    <td><button class="mini-btn" onclick="editPoem(${p.id})">Edit</button><button class="mini-btn danger" onclick="delPoem(${p.id})">Delete</button></td></tr>`).join("") + "</table>";
  if (!POEMS.length) qs("#poems-table").innerHTML = `<p class="mut center" style="padding:30px">No poems yet — hit “＋ New Poem”.</p>`;
}
function editPoem(id) { show("editor"); fillEditor(POEMS.find((p) => p.id === id)); }
async function delPoem(id) {
  if (!confirm("Delete this poem forever?")) return;
  await api("/api/admin/poems/" + id, { method: "DELETE" }); toast("Deleted"); poems();
}
// ---------- editor ----------
function editor() { resetEditor(); }
function bindEditor() {
  qs("#poem-form").onsubmit = async (e) => {
    e.preventDefault();
    const body = {
      title: qs("#e-title").value, slug: qs("#e-slug").value, excerpt: qs("#e-excerpt").value, body: qs("#e-body").value,
      category: qs("#e-category").value, moods: qs("#e-moods").value.split(",").map((s) => s.trim()).filter(Boolean),
      language: qs("#e-language").value, status: qs("#e-status").value, featured: qs("#e-featured").checked,
      premium: qs("#e-premium").checked, price_cents: Math.round(parseFloat(qs("#e-price").value || "0") * 100),
      published_at: qs("#e-schedule").value ? new Date(qs("#e-schedule").value).toISOString().replace("T", " ").slice(0, 19) : null,
    };
    if (body.status === "scheduled" && !body.published_at) { toast("Choose a publish date and time for a scheduled poem."); return; }
    if (UP.cover_url) body.cover_url = UP.cover_url;
    if (UP.audio_url) { body.audio_url = UP.audio_url; body.audio_duration = UP.audio_duration; }
    try {
      if (EDIT_ID) { await api("/api/admin/poems/" + EDIT_ID, { method: "PUT", body }); toast("Poem updated ✨"); }
      else { const r = await api("/api/admin/poems", { method: "POST", body }); toast("Poem published ✨"); }
      resetEditor(); show("poems");
    } catch (err) {
      toast("SAVE ERROR: Upload may have succeeded, but the poem details could not be saved. " + err.message);
    }
  };
  qs("#e-audio-file").onchange = (e) => uploadFile(e.target.files[0], "audio");
  qs("#e-cover-file").onchange = (e) => uploadFile(e.target.files[0], "cover");
  qs("#e-new").onclick = resetEditor;
}
function setUploadStatus(kind, message, isError = false) {
  const el = qs(kind === "audio" ? "#e-audio-status" : "#e-cover-status");
  if (!el) return;
  el.textContent = message;
  el.style.color = isError ? "#e06b6b" : "";
  el.style.whiteSpace = "pre-wrap";
}
async function uploadFile(file, kind) {
  if (!file) return;
  const allowed = kind === "audio" ? ["audio/mpeg", "audio/mp4", "audio/aac", "audio/wav", "audio/ogg", "audio/webm"] : ["image/jpeg", "image/png", "image/webp"];
  const maxBytes = kind === "audio" ? 25 * 1024 * 1024 : 5 * 1024 * 1024;
  const label = kind === "audio" ? "MUSIC" : "COVER";
  if (!allowed.includes(file.type)) {
    const message = kind === "audio" ? "Choose an MP3, M4A, AAC, WAV, OGG or WebM audio file. Detected type: " + (file.type || "unknown") : "Choose a JPG, PNG or WebP cover image. Detected type: " + (file.type || "unknown");
    setUploadStatus(kind, label + " ERROR: " + message, true); toast(label + " ERROR: " + message); return;
  }
  if (file.size > maxBytes) {
    const message = kind === "audio" ? "Audio files must be 25 MB or smaller." : "Cover images must be 5 MB or smaller.";
    setUploadStatus(kind, label + " ERROR: " + message, true); toast(label + " ERROR: " + message); return;
  }
  setUploadStatus(kind, label + ": File selected (" + (file.size / 1024 / 1024).toFixed(2) + " MB). Preparing upload…");
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file, file.name);
  setUploadStatus(kind, label + ": Sending file to the secure server. Please wait…");
  let response;
  try {
    response = await fetch(API_URL + "/api/admin/upload-media", {
      method: "POST", body: form, credentials: "include"
    });
  } catch (err) {
    const message = "Could not reach the upload server. " + (err && err.message ? err.message : String(err)) + " Check your connection or the server address.";
    setUploadStatus(kind, "NETWORK ERROR: " + message, true); toast("NETWORK ERROR: " + message); return;
  }
  let raw = "";
  let data = {};
  try { raw = await response.text(); } catch (err) {
    const message = "Server responded with HTTP " + response.status + " but its response could not be read: " + err.message;
    setUploadStatus(kind, "RESPONSE ERROR: " + message, true); toast("RESPONSE ERROR: " + message); return;
  }
  try { data = raw ? JSON.parse(raw) : {}; } catch {
    data = { error: raw.slice(0, 500) || "The server returned an empty, non-JSON response." };
  }
  if (!response.ok) {
    const detail = data.error || data.message || ("HTTP " + response.status + " " + response.statusText);
    const message = (String(detail).startsWith("FILEBASE") ? "" : "HTTP " + response.status + " — ") + detail;
    const source = String(detail).startsWith("FILEBASE") ? "FILEBASE ERROR: " : "SERVER ERROR: ";
    setUploadStatus(kind, source + message, true); toast(source + message); return;
  }
  const public_url = data.public_url;
  if (!public_url) {
    const message = "Server returned HTTP " + response.status + " but no public_url. Response: " + raw.slice(0, 300);
    setUploadStatus(kind, "SERVER RESPONSE ERROR: " + message, true); toast("SERVER RESPONSE ERROR: " + message); return;
  }
  if (kind === "audio") {
    UP.audio_url = public_url;
    const a = new Audio(); a.preload = "metadata"; a.src = public_url;
    a.onloadedmetadata = () => {
      UP.audio_duration = Math.round(a.duration);
      setUploadStatus(kind, "UPLOAD SUCCESS: " + file.name + " (" + fmtTime(a.duration) + ") is attached. Now save the poem.");
    };
    a.onerror = () => setUploadStatus(kind, "UPLOAD SUCCESS, PLAYBACK CHECK FAILED: The file reached storage, but its audio metadata could not be loaded from " + public_url, true);
    setUploadStatus(kind, "UPLOAD SUCCESS: " + file.name + " reached storage and is attached. Save the poem to keep it.");
  } else {
    UP.cover_url = public_url;
    qs("#e-cover-status").innerHTML = '<img src="' + esc(public_url) + '" style="max-height:120px;border-radius:10px;margin-top:8px"><p>UPLOAD SUCCESS: Cover attached. Save the poem to keep it.</p>';
  }
  toast(label + " UPLOAD SUCCESS: File uploaded. Now save the poem to store its URL.");
}
function fillEditor(p) {
  EDIT_ID = p.id;
  UP = { cover_url: null, audio_url: null, audio_duration: null };
  qs("#e-title").value = p.title; qs("#e-slug").value = p.slug; qs("#e-excerpt").value = p.excerpt || "";
  qs("#e-body").value = p.body; qs("#e-category").value = p.category; qs("#e-moods").value = (p.moods || []).join(", ");
  qs("#e-language").value = p.language; qs("#e-status").value = p.status; qs("#e-featured").checked = !!p.featured;
  qs("#e-premium").checked = !!p.premium; qs("#e-price").value = (p.price_cents / 100).toFixed(2);
  qs("#e-schedule").value = p.published_at ? (() => { const d = new Date(String(p.published_at).replace(" ", "T") + "Z"); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); })() : "";
  qs("#e-audio-status").textContent = p.audio_url ? "♪ current audio attached" : "";
  qs("#e-cover-status").innerHTML = p.cover_url ? `<img src="${esc(p.cover_url)}" style="max-height:120px;border-radius:10px;margin-top:8px">` : "";
  qs("#e-heading").textContent = "Edit Poem";
  scrollTo({ top: 0, behavior: "smooth" });
}
function resetEditor() {
  EDIT_ID = null; UP = { cover_url: null, audio_url: null, audio_duration: null };
  qs("#poem-form").reset(); qs("#e-heading").textContent = "＋ New Poem";
  qs("#e-audio-status").textContent = ""; qs("#e-cover-status").innerHTML = "";
}
// ---------- comments ----------
async function comments() {
  const { comments } = await api("/api/admin/comments");
  qs("#comments-table").innerHTML = comments.length ? `<table><tr><th>Poem</th><th>Author</th><th>Comment</th><th>Status</th><th></th></tr>` + comments.map((c) => `
    <tr><td>#${c.poem_id}</td><td>${esc(c.author_name)}</td><td>${esc(c.body)}</td><td><span class="badge">${esc(c.status)}</span></td>
    <td><button class="mini-btn ${c.status === "approved" ? "" : "good"}" onclick="modComment(${c.id}, '${c.status === "approved" ? "pending" : "approved"}')">${c.status === "approved" ? "Unapprove" : "Approve"}</button><button class="mini-btn danger" onclick="delComment(${c.id})">Delete</button></td></tr>`).join("") + "</table>"
    : `<p class="mut center" style="padding:30px">No comments yet.</p>`;
}
async function modComment(id, st) { await api("/api/admin/comments/" + id, { method: "PATCH", body: { status: st } }); comments(); }
async function delComment(id) { if (confirm("Delete comment?")) { await api("/api/comments/" + id, { method: "DELETE" }); comments(); } }
// ---------- requests ----------
async function requests() {
  const { requests } = await api("/api/admin/requests");
  qs("#requests-table").innerHTML = requests.length ? `<table><tr><th>From</th><th>Topic</th><th>Mood / Occasion</th><th>Details</th><th>Status</th><th></th></tr>` + requests.map((r) => `
    <tr><td>${esc(r.name)}<br><span class="mut2" style="font-size:11px">${esc(r.email)}</span></td><td>${esc(r.topic)}</td><td>${esc(r.mood)}${r.occasion ? " · " + esc(r.occasion) : ""}</td><td style="max-width:320px;white-space:pre-wrap">${esc([r.dedication ? "Dedication: " + r.dedication : "", r.message || ""].filter(Boolean).join("\n\n")) || "—"}</td><td><span class="badge">${esc(r.status)}</span></td>
    <td>${["new", "in-progress", "done"].map((s) => `<button class="mini-btn ${r.status === s ? "good" : ""}" onclick="setReq(${r.id}, '${s}')">${s}</button>`).join("")}</td></tr>`).join("") + "</table>"
    : `<p class="mut center" style="padding:30px">No poem requests yet.</p>`;
}
async function setReq(id, st) { await api("/api/admin/requests/" + id, { method: "PATCH", body: { status: st } }); requests(); }
// ---------- commissions ----------
async function commissions() {
  const { commissions } = await api("/api/admin/commissions");
  qs("#comm-table").innerHTML = commissions.length ? `<table><tr><th>Client</th><th>Occasion</th><th>Details</th><th>Budget / deadline</th><th>Status</th><th>Delivery text</th><th>Payment reference</th><th></th></tr>` + commissions.map((c) => `
    <tr><td>${esc(c.email)}</td><td>${esc(c.occasion)}</td><td style="max-width:280px">${esc(c.details)}</td><td>${esc(c.budget)}<br><span class="mut2">${esc(c.deadline || "No deadline")}</span></td><td><span class="badge">${esc(c.status)}</span></td><td><input id="comm-delivery-${c.id}" value="${esc(c.delivery_text || "")}" placeholder="Delivery text" style="min-width:180px"></td><td><input id="comm-payment-${c.id}" value="${esc(c.payment_ref || "")}" placeholder="Payment reference" style="min-width:150px"></td><td>${["new", "in-progress", "delivered", "paid"].map((s) => `<button class="mini-btn ${c.status === s ? "good" : ""}" onclick="setComm(${c.id}, '${s}')">${s}</button>`).join("")}<button class="mini-btn" onclick="saveCommDetails(${c.id}, '${c.status}')">Save details</button></td></tr>`).join("") + "</table>"
    : `<p class="mut center" style="padding:30px">No commissions yet.</p>`;
}
async function setComm(id, st) { await api("/api/admin/commissions/" + id, { method: "PATCH", body: { status: st } }); commissions(); }
async function saveCommDetails(id, status) { await api("/api/admin/commissions/" + id, { method: "PATCH", body: { status, delivery_text: qs("#comm-delivery-" + id).value, payment_ref: qs("#comm-payment-" + id).value } }); toast("Commission details saved."); commissions(); }
// ---------- testimonials ----------
async function testimonials() {
  const { testimonials } = await api("/api/admin/testimonials");
  qs("#testi-table").innerHTML = testimonials.length ? `<table><tr><th>Name</th><th>Message</th><th>Status</th><th></th></tr>` + testimonials.map((t) => `
    <tr><td>${esc(t.name)}</td><td style="max-width:340px">${esc(t.message)}</td><td><span class="badge">${esc(t.status)}</span></td>
    <td><button class="mini-btn good" onclick="modTesti(${t.id}, 'approved')">Approve</button><button class="mini-btn danger" onclick="modTesti(${t.id}, 'rejected')">Reject</button></td></tr>`).join("") + "</table>"
    : `<p class="mut center" style="padding:30px">No guestbook entries yet.</p>`;
}
async function modTesti(id, st) { await api("/api/admin/testimonials/" + id, { method: "PATCH", body: { status: st } }); testimonials(); }
// ---------- subscribers ----------
async function subscribers() {
  const { subscribers } = await api("/api/admin/subscribers");
  qs("#subs-table").innerHTML = subscribers.length ? `<table><tr><th>Email</th><th>Joined</th></tr>${subscribers.map((s) => `<tr><td>${esc(s.email)}</td><td>${timeAgo(s.created_at)}</td></tr>`).join("")}</table>
    <p class="mt"><button class="btn btn-ghost" onclick="exportSubs()">Download CSV</button></p>`
    : `<p class="mut center" style="padding:30px">No subscribers yet.</p>`;
}
async function exportSubs() {
  const { subscribers } = await api("/api/admin/subscribers");
  const csv = "email,joined\n" + subscribers.map((s) => s.email + "," + s.created_at).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "subscribers.csv"; a.click();
}
// ---------- premium payment review ----------
async function premiumClaims() {
  const { claims } = await api("/api/admin/premium-claims");
  qs("#premium-claims-table").innerHTML = claims.length ? `<table><tr><th>Reader</th><th>Poem</th><th>Payment reference</th><th>Submitted</th><th></th></tr>` +
    claims.map(c => `<tr><td>${esc(c.email)}</td><td>${esc(c.poem_title)}</td><td>${esc(c.payment_ref)}</td><td>${timeAgo(c.created_at)}</td><td><button class="mini-btn good" onclick="reviewPremiumClaim(${c.id}, true)">Approve</button><button class="mini-btn danger" onclick="reviewPremiumClaim(${c.id}, false)">Reject</button></td></tr>`).join("") + "</table>" :
    '<p class="mut center" style="padding:30px">No premium payment claims are waiting for review.</p>';
}
async function reviewPremiumClaim(id, approve) {
  if (!approve && !confirm("Reject and remove this payment claim?")) return;
  await api("/api/admin/premium-claims/" + id, { method: approve ? "PATCH" : "DELETE" });
  toast(approve ? "Premium access approved." : "Payment claim rejected.");
  premiumClaims();
}
// ---------- settings ----------
async function settings() {
  const { settings } = await api("/api/admin/settings");
  qs("#s-hero").value = settings.hero_text || "";
  qs("#s-donate").value = settings.donate_link || "";
  qs("#s-premium").value = settings.premium_link || "";
  qs("#s-commprice").value = settings.commission_price || "";
  qs("#settings-form").onsubmit = async (e) => {
    e.preventDefault();
    await api("/api/admin/settings", { method: "PUT", body: { hero_text: qs("#s-hero").value, donate_link: qs("#s-donate").value, premium_link: qs("#s-premium").value, commission_price: qs("#s-commprice").value } });
    toast("Settings saved");
  };
}
// ---------- backup ----------
async function backup() {
  qs("#backup-btn").onclick = async () => {
    const dump = await api("/api/admin/backup");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" }));
    a.download = "jj-the-one-backup-" + new Date().toISOString().slice(0, 10) + ".json"; a.click();
    toast("Backup downloaded ✔. Nightly remote backups use the separate private Filebase bucket.");
  };
}
