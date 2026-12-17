// "We Wish You a Merry Christmas" — traditional carol, arranged and synthesized for Project King.
(() => {
  const music = document.getElementById("christmas-music");
  const toggle = document.getElementById("music-toggle");
  const preference = "project-king:music";
  let startOnEntry = true;
  let resumeWhenVisible = false;
  try { startOnEntry = localStorage.getItem(preference) !== "off"; } catch {}

  function syncControl() {
    const playing = !music.paused && !music.error;
    const action = playing ? "Pause" : "Play";
    toggle.setAttribute("aria-pressed", String(playing));
    toggle.setAttribute("aria-label", action + " Christmas music");
    toggle.title = action + " We Wish You a Merry Christmas";
  }

  async function play(manual) {
    if (music.error) music.load();
    music.volume = .48;
    try {
      await music.play();
    } catch (error) {
      syncControl();
      if (manual && error.name !== "AbortError") {
        showToast("Music couldn’t start. Tap the note to try again.");
      }
    }
  }

  music.addEventListener("playing", syncControl);
  music.addEventListener("pause", syncControl);
  music.addEventListener("error", syncControl);
  toggle.addEventListener("click", () => {
    startOnEntry = false;
    const enable = music.paused || !!music.error;
    if (enable) play(true);
    else music.pause();
    try { localStorage.setItem(preference, enable ? "on" : "off"); } catch {}
  });

  // Start on a deliberate entry into the exchange, never on page load.
  function enter() {
    if (!startOnEntry) return;
    startOnEntry = false;
    play(false);
  }
  document.querySelectorAll('.hero-actions a, .nav-list a:not([href="#home"]), .character-card').forEach(link => {
    link.addEventListener("click", enter, {once:true});
  });
  document.querySelectorAll(".character-card").forEach(card => {
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") enter();
    });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      resumeWhenVisible = !music.paused && !music.error;
      music.pause();
    } else if (resumeWhenVisible) {
      resumeWhenVisible = false;
      play(false);
    }
  });
})();
