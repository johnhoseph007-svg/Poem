let META = { categories: [], moods: [] };
document.addEventListener("DOMContentLoaded", async () => {
  META = await api("/api/poems/meta").catch(() => META);
  qs("#f-category").innerHTML = `<option value="">All categories</option>` + META.categories.map((c) => `<option>${esc(c)}</option>`).join("");
  qs("#f-mood").innerHTML = `<option value="">All moods</option>` + META.moods.map((m) => `<option>${esc(m)}</option>`).join("");
  const p = new URLSearchParams(location.search);
  if (p.get("category")) qs("#f-category").value = p.get("category");
  if (p.get("mood")) qs("#f-mood").value = p.get("mood");
  if (p.get("search")) qs("#f-search").value = p.get("search");
  ["#f-search", "#f-category", "#f-mood", "#f-sort"].forEach((s) => { qs(s).oninput = load; });
  load();
});
async function load() {
  const q = new URLSearchParams();
  if (qs("#f-search").value) q.set("search", qs("#f-search").value);
  if (qs("#f-category").value) q.set("category", qs("#f-category").value);
  if (qs("#f-mood").value) q.set("mood", qs("#f-mood").value);
  if (qs("#f-sort").value) q.set("sort", qs("#f-sort").value);
  qs("#grid").innerHTML = `<p class="mut center">Searching the verses…</p>`;
  try {
    const { poems } = await api("/api/poems?" + q.toString());
    qs("#count").textContent = poems.length + " poem" + (poems.length === 1 ? "" : "s");
    qs("#grid").innerHTML = poems.length ? poems.map(cardHTML).join("") : `<div class="center mut" style="grid-column:1/-1"><p style="font-family:var(--serif);font-size:28px">Nothing here yet…</p><p>The ink is still drying. Check back soon.</p></div>`;
  } catch (e) { qs("#grid").innerHTML = `<p class="center mut">${esc(e.message)}</p>`; }
}
