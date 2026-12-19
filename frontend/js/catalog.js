let META = { categories: [], moods: [] };
let PAGE = 1, TOTAL = 0, LOADING = false, REQUEST_ID = 0;
document.addEventListener("DOMContentLoaded", async () => {
  META = await api("/api/poems/meta").catch(() => META);
  qs("#f-category").innerHTML = `<option value="">All categories</option>` + META.categories.map((c) => `<option>${esc(c)}</option>`).join("");
  qs("#f-mood").innerHTML = `<option value="">All moods</option>` + META.moods.map((m) => `<option>${esc(m)}</option>`).join("");
  const languages = META.languages || [];
  qs("#f-language").innerHTML = `<option value="">All languages</option>` + languages.map((l) => `<option value="${esc(l)}">${esc(l.toUpperCase())}</option>`).join("");
  const p = new URLSearchParams(location.search);
  if (p.get("category")) qs("#f-category").value = p.get("category");
  if (p.get("mood")) qs("#f-mood").value = p.get("mood");
  if (p.get("language")) qs("#f-language").value = p.get("language");
  if (p.get("search")) qs("#f-search").value = p.get("search");
  ["#f-search", "#f-category", "#f-mood", "#f-language", "#f-audio", "#f-sort"].forEach((s) => {
    qs(s).oninput = () => { PAGE = 1; load(true); };
  });
  qs("#load-more").onclick = () => { if (!LOADING && PAGE * 24 < TOTAL) { PAGE += 1; load(false); } };
  qs("#view-grid").onclick = () => setLayout("grid");
  qs("#view-list").onclick = () => setLayout("list");
  setLayout("grid");
  load(true);
});
async function load(reset = true) {
  if (LOADING && !reset) return;
  LOADING = true;
  const requestId = ++REQUEST_ID;
  if (reset) { PAGE = 1; qs("#grid").innerHTML = `<p class="mut center">Searching the verses…</p>`; }
  const q = new URLSearchParams();
  if (qs("#f-search").value) q.set("search", qs("#f-search").value);
  if (qs("#f-category").value) q.set("category", qs("#f-category").value);
  if (qs("#f-mood").value) q.set("mood", qs("#f-mood").value);
  if (qs("#f-language").value) q.set("language", qs("#f-language").value);
  if (qs("#f-audio").value) q.set("has_audio", qs("#f-audio").value);
  if (qs("#f-sort").value) q.set("sort", qs("#f-sort").value);
  q.set("page", String(PAGE));
  try {
    const data = await api("/api/poems?" + q.toString());
    if (requestId !== REQUEST_ID) return;
    const poems = data.poems || [];
    TOTAL = Number(data.total ?? poems.length);
    const shown = reset ? poems.length : Math.min(TOTAL, (PAGE - 1) * 24 + poems.length);
    qs("#count").textContent = `Showing ${shown} of ${TOTAL} poem${TOTAL === 1 ? "" : "s"}`;
    if (reset) qs("#grid").innerHTML = poems.length ? poems.map(cardHTML).join("") : `<div class="center mut" style="grid-column:1/-1"><p style="font-family:var(--serif);font-size:28px">Nothing here yet…</p><p>The ink is still drying. Check back soon.</p></div>`;
    else if (poems.length) qs("#grid").insertAdjacentHTML("beforeend", poems.map(cardHTML).join(""));
    qs("#load-more").hidden = shown >= TOTAL || poems.length < 24;
    if (!TOTAL) qs("#count").textContent = "0 poems";
  } catch (e) {
    if (requestId === REQUEST_ID) { if (!reset) PAGE = Math.max(1, PAGE - 1); qs("#grid").innerHTML = `<p class="center mut">${esc(e.message)}</p>`; }
  } finally {
    if (requestId === REQUEST_ID) LOADING = false;
  }
}
function setLayout(layout) {
  const grid = qs("#grid");
  grid.classList.toggle("editorial-list", layout === "list");
  qs("#view-grid").classList.toggle("on", layout === "grid");
  qs("#view-list").classList.toggle("on", layout === "list");
  qs("#view-grid").setAttribute("aria-pressed", String(layout === "grid"));
  qs("#view-list").setAttribute("aria-pressed", String(layout === "list"));
}
