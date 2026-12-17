"use strict";
const toast = document.getElementById("toast");
let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2600);
}

(() => {
  const home = document.getElementById("home");
  const snowfall = document.getElementById("snowfall");
  const video = document.getElementById("hero-video");
  const snowToggle = document.getElementById("snow-toggle");
  const videoToggle = document.getElementById("video-toggle");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controls = document.querySelector(".snowglobe-controls");
  const nav = document.querySelector(".side-nav");
  const links = Array.from(nav.querySelectorAll(".nav-list a"));
  const pages = links.map(link => document.querySelector(link.hash));
  function preference(name) {
    try { return localStorage.getItem("project-king:" + name); } catch { return null; }
  }
  function remember(name, on) {
    try { localStorage.setItem("project-king:" + name, on ? "on" : "off"); } catch {}
  }
  const defaultState = name => (preference(name) || (reduced.matches ? "off" : "on")) === "on";
  let snowOn = defaultState("snow");
  let movieOn = defaultState("movie");
  let inView = false;

  for (let i=0; i<32; i++) {
    const flake = document.createElement("i");
    const duration = 12 + Math.random() * 15;
    flake.className = "snowflake";
    flake.style.cssText = "--x:"+ Math.random()*100 +"%;--size:"+ (1.6 + Math.random()*2.7) +
      "px;--drift:"+ (Math.random()-.5)*86 +"px;--duration:"+duration+
      "s;--delay:"+(-Math.random()*duration)+"s;--opacity:"+(0.3+Math.random()*.5);
    snowfall.appendChild(flake);
  }
  function label(button, on, target) {
    button.setAttribute("aria-pressed", String(on));
    button.title = (on ? "Pause " : "Play ") + target;
    button.setAttribute("aria-label", button.title);
  }
  function syncScene() {
    const active = inView && !document.hidden && !document.querySelector("dialog[open]");
    home.classList.toggle("sleeping",!active);
    home.classList.toggle("snow-off", !snowOn);
    document.documentElement.classList.toggle("quiet", !movieOn);
    label(snowToggle, snowOn, "snowfall");
    label(videoToggle, movieOn, "animation");
    if (!active || !movieOn) video.pause();
    else if (video.paused) video.play().catch(e => {
      if (e.name === "AbortError" || !movieOn) return;
      movieOn = false;
      label(videoToggle, false, "animation");
    });
  }
  snowToggle.addEventListener("click", () => {
    snowOn = !snowOn; remember("snow",snowOn); syncScene();
  });
  videoToggle.addEventListener("click", () => {
    movieOn = !movieOn;
    remember("movie",movieOn);
    if (movieOn && video.error) video.load();
    syncScene();
  });
  const homeObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting && entry.intersectionRatio > 0;
    controls.classList.toggle("away-from-home", entry.intersectionRatio < .48);
    syncScene();
  }, {threshold:[0,.01,.48]});
  homeObserver.observe(home);
  document.addEventListener("visibilitychange",syncScene);
  window.addEventListener("pageshow",syncScene);
  reduced.addEventListener("change", () => {
    movieOn = defaultState("movie");
    snowOn = defaultState("snow");
    syncScene();
  });
  for (const dialog of document.querySelectorAll("dialog:not(#orchard)")) {
    dialog.querySelector(".dismiss").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    new MutationObserver(syncScene).observe(dialog, {attributes:true,attributeFilter:["open"]});
  }
  // Highlight the chapter in view, including when visitors scroll instead of using links.
  let previous = -1;
  function followScroll() {
    const line = innerHeight * .42;
    let current = 0;
    for (let i=1;i<pages.length;i++) if (pages[i].getBoundingClientRect().top <= line) current = i;
    if (current === previous) return;
    previous = current;
    nav.classList.toggle("scrolled",current!==0);
    links.forEach((link,i) => {
      if (i === current) link.setAttribute("aria-current","page");
      else link.removeAttribute("aria-current");
    });
  }
  followScroll();
  window.addEventListener("scroll",followScroll,{passive:true});
  window.addEventListener("resize",followScroll);
  syncScene();
})();
