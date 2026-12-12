// A standard image link still works if dialogs or scripting are unavailable.
const open = document.getElementById('poster');
const dialog = document.getElementById('poster-dialog');
if (open && dialog?.showModal) {
  const image = dialog.querySelector('[data-picture]');
  function show() {
    if (dialog.open) return;
    if (!image.hasAttribute('src')) image.src = open.href;
    dialog.showModal();
  }
  open.setAttribute('aria-haspopup','dialog');
  open.addEventListener('click',event=>{
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show();
  });
  dialog.addEventListener('click',event=>{
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close',()=>{
    if (location.hash === '#poster') history.replaceState(history.state, '', location.pathname + location.search);
    open.focus({preventScroll:true});
  });
  function checkLink() {
    if (location.hash === '#poster') show();
    else if (dialog.open) dialog.close();
  }
  window.addEventListener('hashchange',checkLink);
  checkLink();
}
