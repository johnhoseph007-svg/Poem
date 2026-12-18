let META = { categories: [], moods: [] };
document.addEventListener("DOMContentLoaded", async () => {
  META = await api("/api/poems/meta").catch(() => META);
  qs("#f-category").innerHTML = `<option value="">All categories</option>` + META.categories.map((c) => `<option>${esc(c)}</option>`).join("");
  qs("#f-mood").innerHTML = `<option value="">All moods</option>` + META.moods.map((m) => `<option>${esc(m)}</option>`).join("");
  const languageData = await api("/api/poems").catch(() => ({ poems: [] }));
  const languages = [...new Set(languageData.poems.map((p) => p.language).filter(Boolean))].sort();
  qs("#f-language").innerHTML = `<option value="">All languages</option>` + languages.map((l) => `<option value="${esc(l)}">${esc(l.toUpperCase())}</option>`).join("");
  const p = new URLSearchParams(location.search);
  if (p.get("category")) qs("#f-category").value = p.get("category");
  if (p.get("mood")) qs("#f-mood").value = p.get("mood");
  if (p.get("language")) qs("#f-language").value = p.get("language");
  if (p.get("search")) qs("#f-search").value = p.get("search");
  ["#f-search", "#f-category", "#f-mood", "#f-language", "#f-audio", "#f-sort"].forEach((s) => { qs(s).oninput = load; });
  qs("#view-grid").onclick = () => setLayout("grid");
  qs("#view-list").onclick = () => setLayout("list");
  setLayout("grid");
  load();
});
async function load() {
  const q = new URLSearchParams();
  if (qs("#f-search").value) q.set("search", qs("#f-search").value);
  if (qs("#f-category").value) q.set("category", qs("#f-category").value);
  if (qs("#f-mood").value) q.set("mood", qs("#f-mood").value);
  if (qs("#f-language").value) q.set("language", qs("#f-language").value);
  if (qs("#f-audio").value) q.set("has_audio", qs("#f-audio").value);
  if (qs("#f-sort").value) q.set("sort", qs("#f-sort").value);
  qs("#grid").innerHTML = `<p class="mut center">Searching the verses…</p>`;
  try {
    const { poems } = await api("/api/poems?" + q.toString());
    qs("#count").textContent = poems.length + " poem" + (poems.length === 1 ? "" : "s");
    qs("#grid").innerHTML = poems.length ? poems.map(cardHTML).join("") : `<div class="center mut" style="grid-column:1/-1"><p style="font-family:var(--serif);font-size:28px">Nothing here yet…</p><p>The ink is still drying. Check back soon.</p></div>`;
  } catch (e) { qs("#grid").innerHTML = `<p class="center mut">${esc(e.message)}</p>`; }
}

function setLayout(layout) {
  const grid = qs("#grid");
  grid.classList.toggle("editorial-list", layout === "list");
  qs("#view-grid").classList.toggle("on", layout === "grid");
  qs("#view-list").classList.toggle("on", layout === "list");
  qs("#view-grid").setAttribute("aria-pressed", String(layout === "grid"));
  qs("#view-list").setAttribute("aria-pressed", String(layout === "list"));
}
