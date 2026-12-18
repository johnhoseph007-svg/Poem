// Elegant audio player with fade-in/out. attachPlayer(container, url, {autoplay}) -> {el, play, pause}
let jjAudio = null;
window.attachPlayer = function (container, url, opts = {}) {
  container.innerHTML = "";
  const el = document.createElement("div");
  el.className = "player";
  el.innerHTML = `<button class="p-btn" aria-label="play">▶</button>
    <div class="p-track"><div class="p-fill"></div></div>
    <span class="p-time">0:00</span>`;
  container.appendChild(el);
  const audio = new Audio(url);
  audio.preload = "metadata";
  audio.loop = true;
  const btn = el.querySelector(".p-btn"), fill = el.querySelector(".p-fill"), time = el.querySelector(".p-time"), track = el.querySelector(".p-track");
  let fading = null;
  const fade = (to, ms = 1800) => {
    clearInterval(fading);
    const from = audio.volume, steps = 40, dv = (to - from) / steps, dt = ms / steps;
    let i = 0;
    fading = setInterval(() => { i++; audio.volume = Math.max(0, Math.min(1, from + dv * i)); if (i >= steps) clearInterval(fading); }, dt);
  };
  btn.onclick = async () => {
    if (audio.paused) {
      audio.volume = 0;
      await audio.play();
      fade(0.75);
      btn.textContent = "❚❚";
    } else { fade(0, 700); setTimeout(() => { audio.pause(); btn.textContent = "▶"; }, 700); }
  };
  track.onclick = (e) => { const r = track.getBoundingClientRect(); audio.currentTime = ((e.clientX - r.left) / r.width) * (audio.duration || 0); };
  audio.ontimeupdate = () => { fill.style.width = ((audio.currentTime / (audio.duration || 1)) * 100) + "%"; time.textContent = fmtTime(audio.currentTime) + " / " + fmtTime(audio.duration); };
  jjAudio = audio;
  if (opts.autoplay) setTimeout(() => btn.click(), 400);
  return { el, audio, play: () => btn.click(), stop: () => { if (!audio.paused) btn.click(); } };
};
