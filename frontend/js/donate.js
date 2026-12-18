document.addEventListener("DOMContentLoaded", async () => {
  const root = document.querySelector("#donate-action");
  if (!root) return;
  try {
    const data = await api("/api/site-settings");
    const link = data?.settings?.donate_link || "";
    if (!/^https:\/\//i.test(link)) return;
    const safe = new URL(link);
    if (!["https:"].includes(safe.protocol)) return;
    root.innerHTML = '<a class="btn btn-gold" href="' + safe.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + '" target="_blank" rel="noopener noreferrer">Support this work</a>';
  } catch { /* Keep the honest unavailable state when settings cannot load. */ }
});