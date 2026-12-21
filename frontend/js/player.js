// Accessible instrumental player for the poem-reading page.
let jjAudio = null;
window.attachPlayer = function(container, url, opts = {}) {
  container.innerHTML = "";
  const panel = document.createElement("section");
  panel.className = "player-panel";
  panel.setAttribute("aria-label", "Instrumental music player");
  panel.innerHTML = `
    <div class="player-heading"><span class="player-heading-icon" aria-hidden="true">♫</span><div><strong>Instrumental accompaniment</strong><span>Listen while you read</span></div></div>
    <div class="player">
      <button class="p-btn" type="button" aria-label="Play instrumental" aria-pressed="false">▶</button>
      <div class="p-waveform" role="slider" aria-label="Audio progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0">
        <div class="p-wave-bars">${Array.from({length:32},(_,i)=>'<i style="--bar:'+((i*17%13)+5)+'px"></i>').join("")}</div>
        <div class="p-wave-progress"></div>
      </div>
      <span class="p-time" aria-live="off">0:00 / --:--</span>
      <label class="player-volume"><span>VOL</span><input class="p-volume" type="range" min="0" max="1" step="0.05" value="0.72" aria-label="Instrumental volume"></label>
      <button class="p-loop on" type="button" aria-pressed="true" aria-label="Turn looping off">↻</button>
    </div>
    <p class="player-message" role="status">Ready to play</p>`;
  container.appendChild(panel);
  const audio = new Audio(url);
  audio.preload = "metadata";
  audio.loop = true;
  const btn = panel.querySelector(".p-btn");
  const progress = panel.querySelector(".p-wave-progress");
  const wave = panel.querySelector(".p-waveform");
  const time = panel.querySelector(".p-time");
  const volume = panel.querySelector(".p-volume");
  const loop = panel.querySelector(".p-loop");
  const message = panel.querySelector(".player-message");
  const setPlaying = playing => {
    btn.textContent = playing ? "Ⅱ" : "▶";
    btn.setAttribute("aria-label", playing ? "Pause instrumental" : "Play instrumental");
    btn.setAttribute("aria-pressed", String(playing));
  };
  volume.oninput = () => { audio.volume = Number(volume.value); };
  audio.volume = Number(volume.value);
  loop.onclick = () => {
    audio.loop = !audio.loop;
    loop.classList.toggle("on", audio.loop);
    loop.setAttribute("aria-pressed", String(audio.loop));
    loop.setAttribute("aria-label", audio.loop ? "Turn looping off" : "Turn looping on");
  };
  btn.onclick = async () => {
    if (audio.paused) {
      message.textContent = "Loading audio…";
      try { await audio.play(); setPlaying(true); message.textContent = "Now playing"; }
      catch (error) { setPlaying(false); message.textContent = "Playback failed. The audio file may be unavailable or unsupported."; }
    } else {
      audio.pause();
      setPlaying(false);
      message.textContent = "Paused";
    }
  };
  const seekTo = fraction => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) audio.currentTime = Math.max(0, Math.min(1, fraction)) * audio.duration;
  };
  wave.onclick = event => { const r = wave.getBoundingClientRect(); seekTo((event.clientX-r.left)/r.width); };
  wave.onkeydown = event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      if (Number.isFinite(audio.duration)) audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + (event.key === "ArrowRight" ? 5 : -5)));
    }
  };
  audio.onloadedmetadata = () => { time.textContent = "0:00 / " + fmtTime(audio.duration); message.textContent = "Ready to play"; };
  audio.ontimeupdate = () => {
    const pct = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
    progress.style.width = pct + "%";
    wave.setAttribute("aria-valuenow", String(Math.round(pct)));
    time.textContent = fmtTime(audio.currentTime) + " / " + fmtTime(audio.duration);
  };
  audio.onplay = () => { setPlaying(true); message.textContent = "Now playing"; };
  audio.onpause = () => { setPlaying(false); if (!audio.ended && message.textContent === "Now playing") message.textContent = "Paused"; };
  audio.onended = () => { setPlaying(false); message.textContent = "Playback finished"; };
  audio.onerror = () => { setPlaying(false); message.textContent = "Audio could not be loaded. Please check the saved audio file."; };
  jjAudio = audio;
  if (opts.autoplay) audio.play().catch(() => { message.textContent = "Press play to start the instrumental"; });
  return { el: panel, audio, play: () => btn.click(), stop: () => audio.pause() };
};
