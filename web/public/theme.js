// Zet het thema vóór de eerste weergave, zodat er niets flitst.
(() => {
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const set = () => { let t = null; try { t = localStorage.getItem("movara-theme"); } catch { /* geen opslag */ } document.documentElement.classList.toggle("dark", t === "dark" || (t !== "light" && (document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : dark.matches))); };
  set(); new MutationObserver(set).observe(document.documentElement, { attributeFilter: ["data-theme"] }); dark.addEventListener("change", set); addEventListener("movara-theme", set);
})();
