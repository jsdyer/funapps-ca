// Both the gallery and each game read allowed settings from the same controls.
// Values in a link can only select a button, never a module or colour string.
window.funappsMixer = function(panel, change, notify, canCopy) {
  const doc = panel.ownerDocument;
  const fields = [...panel.querySelectorAll('[data-recipe]')].map(row => ({
    key: row.dataset.recipe, cycle: row.querySelector('[data-mix]'),
    choices: [...row.querySelectorAll('[data-pick]')], label: row.getAttribute('aria-label')
  }));
  const params = new URL(doc.location.href).searchParams;
  const defaults = Object.freeze(Object.fromEntries(fields.map(({key,choices})=>[key,choices[0].dataset.pick])));
  let requested = false;
  let look = Object.freeze(Object.fromEntries(fields.map(({key,choices}) => {
    const allowed = choices.map(item => item.dataset.pick);
    const valid = allowed.includes(params.get(key));
    if(valid) requested = true;
    return [key,valid ? params.get(key) : allowed[0]];
  })));
  const input = panel.querySelector('input');
  const reset = panel.querySelector('[data-reset-look]');
  function handle(button,click){
    if(doc !== document){
      button.onpointerdown = button.onmousedown = e => e.preventDefault();
    }
    button.onclick = click;
  }
  if(reset) handle(reset,()=>change(null));
  for(const {key,choices,cycle} of fields){
    const pick = value => {
      if(look?.[key]!==value) change(Object.freeze({...(look || defaults),[key]:value}));
    };
    for(const option of choices) handle(option,()=>pick(option.dataset.pick));
    handle(cycle,()=>{
      const index=choices.findIndex(option=>option.dataset.pick===look?.[key]);
      pick(choices[(index+1)%choices.length].dataset.pick);
    });
  }
  handle(panel.querySelector('[data-shuffle]'),()=>{
    const next={};
    for(const {key,choices} of fields){
      const options=key==='style'?choices.filter(b=>b.dataset.pick!==look?.[key]):choices;
      next[key]=options[Math.floor(Math.random()*options.length)].dataset.pick;
    }
    change(Object.freeze(next));
  });
  handle(panel.querySelector('[data-copy-look]'),async()=>{
    if(!canCopy())return;
    // Don't propagate unrelated visit parameters such as referral codes.
    const u=new URL(doc.location.href);
    const copy=new URL(u.origin+u.pathname);
    if(doc===document)copy.hash='studio';
    else for(const key of ['day','mode','view']){
      if(u.searchParams.has(key))copy.searchParams.set(key,u.searchParams.get(key));
    }
    if(look)for(const {key} of fields)copy.searchParams.set(key,look[key]);
    try{
      await doc.defaultView.navigator.clipboard.writeText(copy.href);
      notify(look ? 'Link copied with your Studio look.' : 'Link copied with this view.');
    }catch{
      input.hidden=false;
      input.value=copy.href;
      input.focus();
      input.select();
      input.onblur=()=>{input.hidden=true;};
    }
  });
  return {
    defaults, requested,
    get look(){return look;},
    mark(next,url){
      look=next;
      if(reset)reset.setAttribute('aria-pressed',String(!look));
      input.hidden=true;
      for(const {key,choices,cycle,label} of fields){
        if(next)url?.searchParams.set(key,look[key]);
        else if(url?.searchParams.has(key))url.searchParams.delete(key);
        cycle.textContent=label;
        for(const option of choices){
          const selected=option.dataset.pick===look?.[key];
          option.setAttribute('aria-pressed',String(selected));
          if(selected)cycle.textContent=option.textContent;
        }
        cycle.setAttribute('aria-label',label+' · '+(look ? cycle.textContent : 'Original')+'. Next option');
      }
    }
  };
};
