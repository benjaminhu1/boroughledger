// Applies a saved colour theme before the first paint, so a dark-mode choice
// never flashes light. Loaded as a same-origin file because the CSP blocks
// inline scripts. "system" (or nothing saved) leaves the OS setting in charge.
try {
  var t = localStorage.getItem('boroughledger:theme')
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t)
} catch (e) {
  /* storage unavailable: follow the system setting */
}
