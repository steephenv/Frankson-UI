/** Runs before first paint: marks that scripts are available and whether to play the introduction. */
(function boot() {
  const root = document.documentElement;
  root.classList.add('js');

  let seen = false;
  try { seen = sessionStorage.getItem('intro-seen') === '1'; } catch { /* storage blocked */ }
  const params = new URLSearchParams(window.location.search);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const playIntro = !seen && !calm && !params.has('preview') && !window.location.hash;
  if (playIntro) root.classList.add('intro-pending');

  // If the main script never starts, show the page instead of leaving the visitor on a curtain.
  window.setTimeout(() => {
    if (!root.classList.contains('ready')) root.classList.remove('js', 'intro-pending');
  }, 9000);
}());
