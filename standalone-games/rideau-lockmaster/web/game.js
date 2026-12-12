import {passages, dailyPassage, par, initialState, allowed, advance, target} from './locks.mjs';
import {river} from './river.mjs';

const $=id=>document.getElementById(id);
const original=river($('board'));
let draw=original;
const totalPar=passages.reduce((sum,p)=>sum+par(p),0);
const modes={classic:{index:0,scores:[]},daily:{index:0,puzzle:dailyPassage()}};
const actions=['fill','drain','gate','move'];
let route=modes.classic;

function bestScore(isDaily,p,score) {
  const key='rideau-'+(isDaily?'daily':'three');
  let best;
  try {
    const record=JSON.parse(localStorage.getItem(key)||'null');
    if(record && record.date===(p.key||'') && Number.isSafeInteger(record.moves))best=record.moves;
    if(score && (!best||score<best)){
      best=score;
      localStorage.setItem(key,JSON.stringify({date:p.key||'',moves:score}));
    }
  }catch{/* Saving is optional. */}
  return best;
}

function render(reset=false) {
  const keyboard=document.activeElement?.matches('.panel button:focus-visible');
  const daily=route===modes.daily;
  const {p,s,index,history}=route;
  const {water,boat,gate,steps}=s,which=target(s);
  const done=boat===2,match=water===p[which];
  const targetMoves=par(p),final=daily||index===2;
  const total=(daily?0:route.scores.slice(0,index).reduce((sum,x)=>sum+x,0))+steps;
  const goal=daily?targetMoves:totalPar;
  const best=bestScore(daily,p,final&&done?total:null);
  $('best').textContent=best?'Best '+best+' moves':'Aim for '+goal+' moves';
  $('route').textContent=daily?'Daily · '+p.key+' UTC':'Passage '+(index+1)+' of 3';
  $('progress').textContent=daily?'Range 0–4 · No overflow':'Trip · '+total+' moves';
  $('stage').textContent=p.name;
  $('moves').textContent=steps+(steps===1?' move':' moves')+' · Target '+targetMoves+' · '+['At entry','Inside','At exit'][boat];
  $('entry').textContent=p.entry;$('chamber').textContent=water;$('exit').textContent=p.exit;
  for(const id of ['entry','exit'])$(id).parentElement.classList.toggle('goal',which===id);
  $('fill').textContent='↑ Fill +'+p.fill;
  $('drain').textContent='↓ Drain −'+p.drain;
  $('gate').textContent=gate?'Close '+gate+' gate':'Open '+which+' gate';
  for(const id of actions){
    $(id).disabled=!allowed(p,s,id);
    $(id).classList.toggle('ready', !done && (gate===which ? id==='move' : (gate||match) ? id==='gate' : id==='fill'||id==='drain'));
  }
  $('undo').disabled=!history.length;
  $('next').hidden=!done;
  const share=$('shareResult');
  share.hidden=!done||!final;
  if(!share.hidden){
    const label=daily?'Daily lock '+p.key:'Three locks';
    share.textContent='Copy score';
    share.onclick=async()=>{
      const url=new URL('https://funapps.ca/play/rideau-lockmaster/');
      if(daily)url.searchParams.set('mode','daily');
      if(window.funappsViews?.alternate)url.searchParams.set('view','3d');
      const result='Rideau Lockmaster · '+label+' in '+total+' moves. '+url;
      try{await navigator.clipboard.writeText(result);share.textContent='Copied!';}
      catch{window.prompt('Copy your result',result);}
    };
  }
  $('next').textContent=daily?'Try again':final?'Replay all three':'Next passage →';
  let note;
  if(done){
    note=final?(total===goal?'Perfect run! '+total+' moves.':'Trip complete in '+total+' moves. Target '+goal+'.')
      :(steps===targetMoves?'Perfect passage! ':'Through the lock! ')+steps+' moves.';
  }else if(gate){
    note=gate===which?'Gate open. Move the boat '+(boat?'to the exit.':'inside.'):'Close the entry gate behind the boat.';
  }else if(match){
    note='Water level '+water+' matches. Open the '+which+' gate.';
  }else{
    note='Match the '+which+'. Get the chamber from '+water+' to '+p[which]+'.';
  }
  $('message').textContent=note;
  draw(p,s,daily?1:index,reset);
  if(keyboard){
    const focus=done?$('next'):document.querySelector('.actions .ready:enabled');
    if(focus)focus.focus({preventScroll:true});
  }
}

function restart() {
  route.p=route.puzzle||passages[route.index];
  route.s=initialState(route.p);route.history=[];
  render(true);
}
function select(mode){
  if(mode==='daily'){
    const p=dailyPassage();
    if(modes.daily.puzzle.key!==p.key)modes.daily={index:0,puzzle:p};
  }
  route=modes[mode];
  for(const key of Object.keys(modes))$(key).setAttribute('aria-pressed',String(key===mode));
  if(route.s)render(true);else restart();
}
function act(id){
  const next=advance(route.p,route.s,id);
  if(next===route.s)return;
  route.history.push(route.s);
  route.s=next;render();
}
function undo(){
  if(route.history.length){route.s=route.history.pop();render();}
}

$('classic').onclick=()=>select('classic');
$('daily').onclick=()=>select('daily');
$('undo').onclick=undo;$('reset').onclick=restart;
$('next').onclick=()=>{
  if(route===modes.daily){route.puzzle=dailyPassage();}
  else{
    route.scores[route.index]=route.s.steps;
    route.index=(route.index+1)%passages.length;
    if(!route.index)route.scores=[];
  }
  restart();
};
for(const id of actions)$(id).onclick=()=>act(id);
window.addEventListener('keydown',event=>{
  if(event.ctrlKey||event.metaKey||event.altKey||event.target.closest('summary,details,a'))return;
  const id={arrowup:'fill',arrowdown:'drain',g:'gate',m:'move',z:'undo'}[event.key.toLowerCase()];
  if(!id)return;
  event.preventDefault();
  if(!event.repeat){if(id==='undo')undo();else act(id);}
});
select(new URLSearchParams(location.search).get('mode')==='daily'?'daily':'classic');

// The route, history and scores above are shared by both renderers. Until the
// first 3D request there is no WebGL context and no 3D download.
let model;
let version=0;
window.funappsViews?.register(async alternate=>{
  const token=++version;
  const board=$('board');
  if(alternate && !model){
    const {makeDiorama}=await import('./diorama.mjs');
    if(token!==version)return;
    const canvas=document.createElement('canvas');
    canvas.id='diorama';
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label','Miniature canal lock viewed from above. The boat travels from left to right.');
    const view=makeDiorama(canvas,active=>{
      canvas.remove();
      model=null;
      if(active){
        draw=original;board.hidden=false;
        draw(route.p,route.s,route===modes.daily?1:route.index,true);
        window.funappsViews?.fallback();
      }
    });
    canvas.hidden=true;board.after(canvas);
    model={canvas,...view};
  }
  const nextDraw=alternate?model.paint:original;
  nextDraw(route.p,route.s,route===modes.daily?1:route.index,true);
  if(model){
    if(!alternate)model.stop();
    model.canvas.hidden=!alternate;
  }
  draw=nextDraw;
  board.hidden=alternate;
});
