// Lightweight instrumental player with CSS waveform and no external audio dependency.
let jjAudio=null;
window.attachPlayer=function(container,url,opts={}){
  container.innerHTML="";const el=document.createElement("div");el.className="player";
  const bars=Array.from({length:32},(_,i)=>'<i style="--bar:'+((i*17%13)+5)+'px"></i>').join("");
  el.innerHTML='<button class="p-btn" type="button" aria-label="Play instrumental">▶</button><div class="p-waveform" role="slider" aria-label="Audio progress" tabindex="0"><div class="p-wave-bars">'+bars+'</div><div class="p-wave-progress"></div></div><span class="p-time">0:00</span><label class="player-volume"><span>VOL</span><input class="p-volume" type="range" min="0" max="1" step="0.05" value="0.72" aria-label="Instrumental volume"></label><button class="p-loop on" type="button" aria-pressed="true" aria-label="Loop instrumental">↻</button>';
  container.appendChild(el);const audio=new Audio(url);audio.preload="metadata";audio.loop=true;
  const btn=el.querySelector(".p-btn"),progress=el.querySelector(".p-wave-progress"),wave=el.querySelector(".p-waveform"),time=el.querySelector(".p-time"),volume=el.querySelector(".p-volume"),loop=el.querySelector(".p-loop");
  audio.volume=Number(volume.value);volume.oninput=()=>audio.volume=Number(volume.value);
  loop.onclick=()=>{audio.loop=!audio.loop;loop.classList.toggle("on",audio.loop);loop.setAttribute("aria-pressed",String(audio.loop));};
  btn.onclick=async()=>{if(audio.paused){try{await audio.play();btn.textContent="❚❚";btn.setAttribute("aria-label","Pause instrumental");}catch{toast("Audio could not be played. Check the audio file URL.");}}else{audio.pause();btn.textContent="▶";btn.setAttribute("aria-label","Play instrumental");}};
  const seek=e=>{const r=wave.getBoundingClientRect();audio.currentTime=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*(audio.duration||0);};
  wave.onclick=seek;wave.onkeydown=e=>{if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();audio.currentTime=Math.max(0,Math.min(audio.duration||0,audio.currentTime+(e.key==="ArrowRight"?5:-5)));}};
  audio.ontimeupdate=()=>{progress.style.width=((audio.currentTime/(audio.duration||1))*100)+"%";time.textContent=fmtTime(audio.currentTime)+" / "+fmtTime(audio.duration);};
  audio.onended=()=>{btn.textContent="▶";};jjAudio=audio;
  if(opts.autoplay)audio.play().then(()=>{btn.textContent="❚❚";}).catch(()=>{});
  return{el,audio,play:()=>btn.click(),stop:()=>audio.pause()};
};
