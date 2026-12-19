document.addEventListener("DOMContentLoaded", async () => {
  try {
    const [featured, latest, trending, meta, siteSettings] = await Promise.all([api("/api/poems/featured"),api("/api/poems?sort=newest"),api("/api/poems/trending"),api("/api/poems/meta"),api("/api/site-settings").catch(() => ({ settings: {} }))]);
    if (siteSettings.settings?.hero_text) qs(".hero .lead").textContent = siteSettings.settings.hero_text;
    const poems = latest.poems || [];
    const dailyActions = qs("#daily-poem .btn-row"); if (dailyActions && !qs("#daily-archive-link")) dailyActions.insertAdjacentHTML("beforeend", '<a class="btn btn-ghost" id="daily-archive-link" href="daily.html">Daily archive</a>');
    const audioPoems = poems.filter(p => p.audio_url).slice(0, 5); if (audioPoems.length) { const section = document.createElement("section"); section.className = "section"; section.innerHTML = '<div class="container"><div class="sec-head"><div><p class="eyebrow">Listen and linger</p><h2 class="h-serif">Instrumental journeys</h2></div></div><div class="grid" id="audio-playlist"></div></div>'; const anchor = qs("#trend-grid")?.closest("section"); if (anchor) anchor.after(section); section.querySelector("#audio-playlist").innerHTML = audioPoems.map(p => '<article class="card"><div class="card-body"><p class="eyebrow">Instrumental</p><h3 class="card-title">' + esc(p.title) + '</h3><div class="playlist-player" id="playlist-' + p.id + '"></div><a class="gold" href="poem.html?slug=' + encodeURIComponent(p.slug) + '">Read poem →</a></div></article>').join(""); audioPoems.forEach(p => attachPlayer(section.querySelector("#playlist-"+p.id),p.audio_url,{autoplay:false})); }
    if (poems.length) {
      const day = Math.floor(Date.now()/86400000), daily = poems[day % poems.length];
      const section = qs("#daily-poem");
      if (section) { section.style.display=""; qs("#daily-title").textContent=daily.title; qs("#daily-excerpt").textContent=daily.excerpt || (daily.body||"").slice(0,180); qs("#daily-read").href="poem.html?slug="+encodeURIComponent(daily.slug); qs("#daily-share").onclick=()=>sharePoem(daily.title,daily.slug); }
    }
    const poem=featured.poem;
    if(poem){qs("#feat-title").textContent=poem.title;qs("#feat-ex").textContent=poem.excerpt||poem.body.slice(0,160)+"…";qs("#feat-badges").innerHTML='<span class="badge solid">Featured</span><span class="badge">'+esc(poem.category)+'</span>'+(poem.moods||[]).map(m=>'<span class="badge">'+esc(m)+'</span>').join("");qs("#feat-meta").innerHTML=metaRow(poem);qs("#feat-read").href="poem.html?slug="+encodeURIComponent(poem.slug);const holder=qs("#feat-player");if(poem.audio_url&&window.attachPlayer)attachPlayer(holder,poem.audio_url,{autoplay:false});else if(holder)holder.style.display="none";}
    qs("#latest-grid").innerHTML=poems.slice(0,6).map(cardHTML).join("");
    qs("#trend-grid").innerHTML=trending.poems.slice(0,4).map(cardHTML).join("");
    qs("#moods").innerHTML=meta.moods.map(m=>'<button class="mood" onclick="location.href=\'catalog.html?mood='+encodeURIComponent(m)+'\'">'+esc(m)+'</button>').join("")||'<span class="mut">Moods appear once poems are published.</span>';
  } catch(e){console.warn(e);}
  const f=qs("#news-form");if(f)f.onsubmit=async e=>{e.preventDefault();try{await api("/api/newsletter",{method:"POST",body:{email:qs("#news-email").value}});toast("You're following JJ_THE ONE ✨ Updates will use the existing newsletter list.");f.reset();}catch(err){toast(err.message);}};
});
