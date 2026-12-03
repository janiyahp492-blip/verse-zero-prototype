// Vite entry point.
//
// The game is intentionally loaded as classic scripts (see index.html) so that
// public/game.js stays a plain App Lab script: top-level `var`s become globals
// exactly like they do in App Lab. This module only keeps the dev server happy.
if (import.meta.hot) {
  import.meta.hot.accept();
}

console.log("[verse-zero] preview ready — public/game.js is the App Lab script");
