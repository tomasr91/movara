// Zet het thema vóór de eerste weergave, zodat er niets flitst.
(() => {
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const set = () => { let t = null; try { t = localStorage.getItem("movara-theme"); } catch { /* geen opslag */ } document.documentElement.classList.toggle("dark", t === "dark" || (t !== "light" && dark.matches)); };
  set(); dark.addEventListener("change", set); addEventListener("movara-theme", set);
})();
