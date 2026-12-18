document.addEventListener("DOMContentLoaded", async () => {
  const saved = JSON.parse(localStorage.getItem("jj-library-saved") || "[]");
  const history = JSON.parse(localStorage.getItem("jj-library-history") || "[]");
  const ids = [...new Set([...saved, ...history])].slice(0, 100);
  const cache = JSON.parse(localStorage.getItem("jj-poem-cache") || "{}");
  const found = await Promise.all(ids.map(async (slug) => {
    try { const poem = (await api("/api/poems/" + encodeURIComponent(slug))).poem; cache[slug] = { poem }; return poem; }
    catch { return cache[slug]?.poem || null; }
  }));
  localStorage.setItem("jj-poem-cache", JSON.stringify(cache));
  const poems = new Map(found.filter(Boolean).map(p => [p.slug, p]));
  const render = (list, target, empty) => {
    const cards = list.map(slug => poems.get(slug)).filter(Boolean);
    qs(target).innerHTML = cards.length ? cards.map(cardHTML).join("") : '<p class="mut center" style="grid-column:1/-1">' + empty + '</p>';
  };
  render(saved, "#library-saved", "Your saved poems will appear here. Open a poem and choose Save to Library.");
  render(history, "#library-history", "Your recently read poems will appear here.");
});