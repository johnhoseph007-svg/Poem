// Elegant audio player with fade-in/out. attachPlayer(container, url, {autoplay}) -> {el, play, pause}
let jjAudio = null;
window.attachPlayer = function (container, url, opts = {}) {
  container.innerHTML = "";
  const el = document.createElement("div");
  el.className = "player";
  el.innerHTML = `<button class="p-btn" type="button" aria-label="Play instrumental">▶</button>
    <div class="p-track" role="slider" aria-label="Audio progress" tabindex="0"><div class="p-fill"></div></div>
    <span class="p-time">0:00</span>
    <label class="player-volume"><span>VOL</span><input class="p-volume" type="range" min="0" max="1" step="0.05" value="0.72" aria-label="Instrumental volume"></label>
    <button class="p-loop on" type="button" aria-pressed="true" aria-label="Loop instrumental">↻</button>`;
  container.appendChild(el);
  const audio = new Audio(url);
  audio.preload = "metadata";
  audio.loop = true;
  const btn = el.querySelector(".p-btn"), fill = el.querySelector(".p-fill"), time = el.querySelector(".p-time"), track = el.querySelector(".p-track");
  const volume = el.querySelector(".p-volume"), loop = el.querySelector(".p-loop");
  audio.volume = Number(volume.value);
  volume.oninput = () => { audio.volume = Number(volume.value); };
  loop.onclick = () => { audio.loop = !audio.loop; loop.classList.toggle("on", audio.loop); loop.setAttribute("aria-pressed", String(audio.loop)); };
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
      fade(Number(volume.value));
      btn.textContent = "❚❚";
      btn.setAttribute("aria-label", "Pause instrumental");
    } else { fade(0, 700); setTimeout(() => { audio.pause(); btn.textContent = "▶"; btn.setAttribute("aria-label", "Play instrumental"); }, 700); }
  };
  track.onclick = (e) => { const r = track.getBoundingClientRect(); audio.currentTime = ((e.clientX - r.left) / r.width) * (audio.duration || 0); };
  audio.ontimeupdate = () => { fill.style.width = ((audio.currentTime / (audio.duration || 1)) * 100) + "%"; time.textContent = fmtTime(audio.currentTime) + " / " + fmtTime(audio.duration); };
  jjAudio = audio;
  if (opts.autoplay) setTimeout(() => btn.click(), 400);
  return { el, audio, play: () => btn.click(), stop: () => { if (!audio.paused) btn.click(); } };
};
