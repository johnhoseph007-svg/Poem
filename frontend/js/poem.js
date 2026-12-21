let POEM = null, ME = null, REVEAL = true, AUTO = false, AUTO_FRAME = 0, AUTO_SPEED = 4;
document.addEventListener("DOMContentLoaded", init);
async function init() {
  const slug = new URLSearchParams(location.search).get("slug");
  if (!slug) { location.href = "catalog.html"; return; }
  ME = await api("/api/me").catch(() => null);
  try {
    let data; try { data = await api("/api/poems/" + encodeURIComponent(slug)); const cache = JSON.parse(localStorage.getItem("jj-poem-cache") || "{}"); cache[slug] = data; localStorage.setItem("jj-poem-cache", JSON.stringify(cache)); } catch (err) { const cache = JSON.parse(localStorage.getItem("jj-poem-cache") || "{}"); if (!cache[slug]) throw err; data = cache[slug]; toast("Offline reading — showing your last saved copy."); } POEM = data.poem; render(data);
    api("/api/poems/" + POEM.id + "/view", { method: "POST", body: {} }).then(r => { const el = qs("#v-count"); if (el && r.views) el.textContent = "👁 " + r.views; }).catch(() => {});
  } catch (e) { qs("#read-area").innerHTML = `<div class="center" style="padding:120px 24px"><p class="h-serif" style="font-size:34px">The verse you seek is not here.</p><p class="mut mt"><a class="gold" href="catalog.html">← Back to the catalog</a></p></div>`; }
}
function render({ poem, myRating, liked, translation, paymentPending }) {
  document.title = poem.title + " — " + SITE_NAME;
  qs("#p-badges").innerHTML = `<span class="badge">${esc(poem.category)}</span>` + (poem.moods || []).map(m => `<span class="badge">${esc(m)}</span>`).join("") + (poem.premium ? '<span class="badge solid">✦ Premium</span>' : "");
  qs("#p-title").textContent = poem.title;
  qs("#p-sub").innerHTML = `<span id="v-count">👁 ${poem.views}</span> · ◷ ${Math.max(1, Math.round(poem.read_seconds / 60))} min read · ${new Date((poem.published_at || "").replace(" ", "T") + "Z").toLocaleDateString()}`;
  const tools = qs("#tools");
  tools.insertAdjacentHTML("beforeend", '<button class="tool" id="save-poem" type="button">＋ Save to Library</button><button class="tool" id="contrast-toggle" type="button" aria-pressed="false">◐ High contrast</button>');
  const saved = jjReadList("jj-library-saved").includes(poem.slug), saveBtn = qs("#save-poem");
  saveBtn.textContent = saved ? "✓ Saved to Library" : "＋ Save to Library"; saveBtn.classList.toggle("on", saved);
  saveBtn.onclick = () => { const on = jjSavePoem(poem.slug); saveBtn.textContent = on ? "✓ Saved to Library" : "＋ Save to Library"; saveBtn.classList.toggle("on", on); toast(on ? "Saved to your library" : "Removed from your library"); };
  const contrast = qs("#contrast-toggle");
  contrast.onclick = () => { const on = document.body.classList.toggle("theme-contrast"); contrast.classList.toggle("on", on); contrast.setAttribute("aria-pressed", String(on)); };
  jjTrackRead(poem.slug);
  const started = Date.now(); let last = started;
  const accountReading = () => { const now = Date.now(), elapsed = Math.floor((now-last)/1000); if (elapsed > 0 && elapsed < 90) { const st = JSON.parse(localStorage.getItem("jj-reading-stats") || '{"reads":0,"seconds":0,"last":null}'); st.seconds = (st.seconds || 0) + elapsed; localStorage.setItem("jj-reading-stats", JSON.stringify(st)); } last = now; };
  const interval = setInterval(accountReading, 30000); addEventListener("pagehide", () => { clearInterval(interval); accountReading(); }, { once:true });
  const t = qs("#p-translate");
  if (translation) { t.style.display = ""; t.innerHTML = `<span class="badge solid">Also available in ${esc(translation.lang.toUpperCase())}</span> <a href="#" class="gold" id="swap-lang">Read translation</a>`; qs("#swap-lang").onclick = e => { e.preventDefault(); swapTranslation(translation); }; }
  if (poem.locked) { renderLock(poem, paymentPending); return; }
  const bodyEl = qs("#p-body"); bodyEl.className = "poem-body";
  bodyEl.innerHTML = poem.body.split(/\n\s*\n/).map(s => `<div class="stanza">${esc(s)}</div>`).join("");
  if (poem.audio_url) { qs("#p-audio").style.display = ""; attachPlayer(qs("#p-audio"), poem.audio_url, { autoplay: false }); qs("#audio-note").style.display = ""; }
  setupReveal(); setupTools(); setupProgress(); setupRating(myRating); setupLike(liked); setupPoemActions(); loadComments();
  qs("#end-title").textContent = poem.title; qs("#p-comments").style.display = "";
}
function swapTranslation(tr) { const bodyEl = qs("#p-body"); bodyEl.innerHTML = tr.body.split(/\n\s*\n/).map(s => `<div class="stanza">${esc(s)}</div>`).join(""); qs("#p-title").textContent = tr.title; bodyEl.classList.remove("no-reveal"); setupReveal(); }
function setupReveal() {
  const stanzas = qsa("#p-body .stanza"); if (!REVEAL) { qs("#p-body").classList.add("no-reveal"); return; }
  qs("#p-body").classList.remove("no-reveal"); stanzas.forEach(s => s.classList.remove("shown"));
  const io = new IntersectionObserver(ents => ents.forEach(e => { if (e.isIntersecting) { setTimeout(() => e.target.classList.add("shown"), 250); if (AUTO) e.target.scrollIntoView({ behavior:"smooth", block:"center" }); io.unobserve(e.target); } }), { threshold:.35 });
  stanzas.forEach(s => io.observe(s));
}
function setupProgress() { const bar = qs("#progress"); addEventListener("scroll", () => { const h = document.documentElement; bar.style.width = ((h.scrollTop / Math.max(1, h.scrollHeight-h.clientHeight))*100) + "%"; }); }
function setupTools() {
  const toolsPanel = qs("#tools"), closeTools = qs("#tools-close"), reopenTools = qs("#tools-reopen");
  if (closeTools && reopenTools && toolsPanel) {
    closeTools.onclick = () => { toolsPanel.classList.add("is-collapsed"); reopenTools.classList.add("is-visible"); reopenTools.focus(); };
    reopenTools.onclick = () => { toolsPanel.classList.remove("is-collapsed"); reopenTools.classList.remove("is-visible"); closeTools.focus(); };
  }
  const sizeRange = qs("#font-size-range"); if (sizeRange) { sizeRange.value = String(Math.round(parseFloat(getComputedStyle(qs("#p-body")).fontSize))); sizeRange.oninput = () => { qs("#p-body").style.fontSize = sizeRange.value + "px"; }; }
  const lineRange = qs("#line-height-range"); if (lineRange) lineRange.oninput = () => { qs("#p-body").style.lineHeight = lineRange.value; };
  const speedRange = qs("#auto-speed"); if (speedRange) speedRange.oninput = () => { AUTO_SPEED = Number(speedRange.value); };
  qsa("#tools .tool[data-act]").forEach(b => b.onclick = () => {
    const act = b.dataset.act;
    if (act === "theme") { setTheme(b.dataset.v); qsa('[data-act="theme"]').forEach(x => x.classList.toggle("on", x===b)); }
    if (act === "font") { qs("#p-body").className = "poem-body" + (b.dataset.v !== "serif" ? " font-"+b.dataset.v : ""); if (!REVEAL) qs("#p-body").classList.add("no-reveal"); qsa('[data-act="font"]').forEach(x => x.classList.toggle("on",x===b)); }
    if (act === "reveal") { REVEAL=!REVEAL; b.classList.toggle("on",REVEAL); setupReveal(); }
    if (act === "auto") { AUTO=!AUTO; b.classList.toggle("on",AUTO); if (AUTO) { toast("Auto-flow on"); runAutoFlow(); } else cancelAnimationFrame(AUTO_FRAME); }
    if (act === "size") { const cur=parseFloat(getComputedStyle(qs("#p-body")).fontSize), next=Math.min(38,Math.max(16,cur+(b.dataset.v==="up"?2:-2))); qs("#p-body").style.fontSize=next+"px"; if(sizeRange) sizeRange.value=String(next); }
    if (act === "top") scrollTo({top:0,behavior:"smooth"});
  });
  const theme = qs('[data-act="theme"][data-v="'+(localStorage.getItem("jj-theme")||"dark")+'"]'); if(theme) theme.classList.add("on");
  const font=qs('[data-act="font"]'), reveal=qs('[data-act="reveal"]'); if(font) font.classList.add("on"); if(reveal) reveal.classList.add("on");
}
function setupRating(my) {
  const box=qs("#rate-box"); box.style.display=""; const stars=qsa("#rate-stars span");
  const paint=n=>stars.forEach((s,i)=>s.style.color=i<n?"var(--gold)":"rgba(255,255,255,.15)");
  if(my){paint(my.stars);qs("#rate-review").value=my.review||"";}
  stars.forEach((s,i)=>{s.onmouseenter=()=>paint(i+1);s.onclick=async()=>{if(!ME?.user){toast("Sign in to rate");location.href="auth.html";return;}try{await api(`/api/poems/${POEM.id}/rate`,{method:"POST",body:{stars:i+1,review:qs("#rate-review").value}});paint(i+1);toast("Thank you for the love ✨");}catch(e){toast(e.message);}};});
  qs("#rate-stars").onmouseleave=()=>paint(my?my.stars:0);
  qs("#rate-btn").onclick=async()=>{if(!ME?.user){toast("Sign in to rate");location.href="auth.html";return;}const n=stars.filter(s=>s.style.color==="var(--gold)").length||5;try{await api(`/api/poems/${POEM.id}/rate`,{method:"POST",body:{stars:n,review:qs("#rate-review").value}});toast("Rating saved ✨");}catch(e){toast(e.message);}};
}

function setupPoemActions() {
  const share = qs("#rail-share"), follow = qs("#rail-follow");
  if (share) share.onclick = () => sharePoem(POEM.title, POEM.slug);
  if (follow) {
    const key = "jj-following-poet";
    const paint = on => { follow.classList.toggle("is-following", on); follow.querySelector(".poem-action-icon").textContent = on ? "✓" : "+"; follow.querySelector(".poem-action-label").textContent = on ? "Following" : "Follow"; };
    paint(localStorage.getItem(key) === "yes");
    follow.onclick = async () => {
      let email = ME?.user?.email || "";
      if (!email) email = (prompt("Enter your email to follow JJ_THE ONE and receive new poem updates:") || "").trim();
      if (!email) return;
      if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email)) { toast("Please enter a valid email address."); return; }
      follow.disabled = true;
      try {
        await api("/api/newsletter", { method: "POST", body: { email } });
        localStorage.setItem(key, "yes"); paint(true);
        toast("You're following JJ_THE ONE ✨ New poem updates will use the existing newsletter list.");
      } catch (error) { toast(error.message || "Could not follow right now."); }
      finally { follow.disabled = false; }
    };
  }
}

function setupLike(liked) { const b=qs("#like-btn");b.style.display="";const paint=on=>{b.querySelector(".poem-action-icon").textContent=on?"♥":"♡";b.querySelector(".poem-action-label").textContent=String(POEM.likes_count || 0);b.classList.toggle("on",on);};paint(liked);b.onclick=async()=>{if(!ME?.user){toast("Sign in to like");location.href="auth.html";return;}try{const r=await api(`/api/poems/${POEM.id}/like`,{method:"POST",body:{on:!b.classList.contains("on")}});POEM.likes_count=r.likes;paint(r.liked);}catch(e){toast(e.message);}};}
async function loadComments(){const {comments}=await api(`/api/poems/${POEM.id}/comments`).catch(()=>({comments:[]}));qs("#cm-list").innerHTML=comments.length?comments.map(c=>`<div class="comment"><span class="c-name">${esc(c.author_name)}</span><span class="c-time">${timeAgo(c.created_at)}</span><p>${esc(c.body)}</p></div>`).join(""):'<p class="mut center">No voices yet. Be the first to speak on this poem.</p>';}
function bindCommentForm(){qs("#cm-form").onsubmit=async e=>{e.preventDefault();if(!ME?.user){toast("Sign in to comment");location.href="auth.html";return;}try{await api(`/api/poems/${POEM.id}/comments`,{method:"POST",body:{body:qs("#cm-text").value}});qs("#cm-text").value="";toast("Your voice has been added ✨");loadComments();}catch(err){toast(err.message);}};}
function renderLock(poem, paymentPending = false){
  qs("#p-audio").style.display="none";qs("#tools").style.display="none";qs("#p-body").innerHTML="";qs("#lock-box").style.display="";
  qs("#lock-price").textContent="$"+((poem.price_cents||500)/100).toFixed(2);
  const pay=qs("#lock-pay");
  api("/api/site-settings").then(({settings})=>{
    const link=settings?.premium_link||"";
    if(/^https:\/\//i.test(link)){pay.href=link;pay.target="_blank";pay.rel="noopener noreferrer";pay.textContent="Pay via secure link";}
    else{pay.removeAttribute("href");pay.textContent="Payment link not configured";pay.setAttribute("aria-disabled","true");}
  }).catch(()=>{pay.removeAttribute("href");pay.textContent="Payment link unavailable";});
  if(paymentPending){qs("#lock-unlock").textContent="Update payment reference";}
  qs("#lock-unlock").onclick=async()=>{
    if(!ME?.user){location.href="auth.html";return;}
    const ref=prompt("After paying, enter your payment reference. The poet will verify it before access is granted:","");
    if(ref===null)return;
    try{
      const result=await api(`/api/premium/${poem.id}/unlock`,{method:"POST",body:{payment_ref:ref}});
      if(result.unlocked){toast("This poem is already unlocked.");location.reload();return;}
      toast("Payment reference submitted. Access will be enabled after the poet verifies it.");
      qs("#lock-unlock").textContent="Update payment reference";
    }catch(e){toast(e.message);}
  };
}
document.addEventListener("DOMContentLoaded",bindCommentForm);
function runAutoFlow(){cancelAnimationFrame(AUTO_FRAME);const step=()=>{if(!AUTO)return;window.scrollBy(0,AUTO_SPEED*.35);AUTO_FRAME=requestAnimationFrame(step);};AUTO_FRAME=requestAnimationFrame(step);}
