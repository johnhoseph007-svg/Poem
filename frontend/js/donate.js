document.addEventListener("DOMContentLoaded", async () => {
  const root = document.querySelector("#donate-action");
  if (!root) return;
  try {
    const data = await api("/api/site-settings");
    const raw = String(data?.settings?.donate_link || "").trim();
    if (!raw) return;
    const number = raw.replace(/[\s().-]/g, "");
    const validKenyan = /^(?:\+254|254|0)(?:7\d{8}|1\d{8})$/.test(number);
    if (!validKenyan) {
      root.textContent = "M-Pesa contributions are being configured. Please check back soon.";
      return;
    }
    const displayNumber = number.startsWith("+254") ? number : number.startsWith("254") ? "+" + number : number;
    const title = document.createElement("p");
    title.className = "eyebrow";
    title.textContent = "Your kindness makes a difference";
    const recipient = document.createElement("h3");
    recipient.className = "h-serif";
    recipient.style.fontSize = "25px";
    recipient.textContent = "JJ_THE ONE – John Joseph";
    const instruction = document.createElement("p");
    instruction.className = "mut";
    instruction.textContent = "Send any amount you feel comfortable giving to this M-Pesa number:";
    const phone = document.createElement("p");
    phone.style.fontSize = "24px";
    phone.style.fontWeight = "700";
    phone.textContent = displayNumber;
    const note = document.createElement("p");
    note.className = "mut";
    note.textContent = "Open M-Pesa, choose Send Money, enter the number, confirm the name above, and send your contribution. Thank you for helping keep the words alive.";
    root.replaceChildren(title, recipient, instruction, phone, note);
  } catch { /* Keep the honest unavailable state when settings cannot load. */ }
});
