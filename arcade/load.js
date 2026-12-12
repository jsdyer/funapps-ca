// Retain links to a particular day, mode or round inside the playable viewport.
(() => {
  const frame = document.querySelector('#fa-frame');
  frame.src = './game.html' + location.search + location.hash;
  frame.addEventListener('load', () => {
    if (document.activeElement === document.body) frame.contentWindow.focus();
  });
})();
