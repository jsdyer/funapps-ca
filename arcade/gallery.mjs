// Render the same illustrations used in the games, without starting three
// game loops. Each preview is a still, drawn only when a setting changes.
function saveCard(source, title, slug, look) {
  const card=document.createElement('canvas');
  card.width=680;card.height=440;
  const c=card.getContext('2d');
  c.fillStyle='#fbf5df';
  c.fillRect(0,0,680,440);
  c.drawImage(source,20,20);
  c.fillStyle='#13354a';
  c.font='bold 24px Fraunces,Georgia,serif';
  c.fillText(title,22,416,425);
  c.textAlign='right';
  c.font='700 16px Outfit,sans-serif';
  c.fillStyle='#993925';
  c.fillText('CANADA   /   funapps.ca',658,414);
  const a=document.createElement('a');
  a.download=[slug,look.style,look.time,look.weather].join('-')+'.png';
  a.href=card.toDataURL('image/png');
  a.click();
}

async function mount(root){
  const panel=root.querySelector('[data-studio-panel]');
  const status=root.querySelector('[role=status]');
  let timeout;
  function notify(text){
    status.textContent=text;
    clearTimeout(timeout);
    timeout=setTimeout(()=>{status.textContent='';},3200);
  }
  const cards=[...root.querySelectorAll('[data-preview]')];
  const mixer=window.funappsMixer(panel,change,notify,()=>true);
  function change(look,initial=false){
    const url=new URL(location.href);
    mixer.mark(look,url);
    for(const card of cards){
      for(const link of card.querySelectorAll('[data-angle-link]')){
        const view=link.dataset.angleLink;
        link.search=new URLSearchParams(view==='original' ? look : {view,...look});
      }
      card.render?.(look);
    }
    if(!initial){
      url.hash='studio';
      try{history.replaceState(history.state,'',url);}catch{}
    }
  }
  change(mixer.look,true);
  panel.hidden=false;
  await Promise.all(cards.map(async card=>{
    const slug=card.dataset.preview;
    const canvas=card.querySelector('canvas');
    const save=card.querySelector('[data-save-card]');
    try {
      const {preview}=await import('/play/'+slug+'/studio.mjs');
      card.render=look=>{
        try{
          preview(canvas,look);
          canvas.hidden=save.hidden=false;
        }catch{
          canvas.hidden=save.hidden=true;
          notify('Preview unavailable. Use the game title to play.');
        }
      };
      save.onclick=()=>saveCard(canvas,card.querySelector('h3').firstChild.textContent.trim(),slug,mixer.look);
      card.render(mixer.look);
    }catch{notify('Preview unavailable. Use the game title to play.');}
  }));
}
const root=document.getElementById('studio');
if(root && window.funappsMixer)mount(root);
