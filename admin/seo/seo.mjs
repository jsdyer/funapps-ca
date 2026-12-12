import {importFiles} from './import.mjs';
import {summarize, suggestion, matchPage, gameRows, csvCell} from './analysis.mjs';

const $ = id => document.getElementById(id);
const fmt = new Intl.NumberFormat('en-CA');
const kinds = {play:'Play',guide:'Guide',mode:'Extra mode',article:'Story',app:'App',other:'Other'};
const names = {games:'Games',pages:'Pages',queries:'Queries',chart:'Dates',countries:'Countries',devices:'Devices',
  appearance:'Search appearance',indexing:'Indexing URLs',issues:'Indexing reasons',inventory:'Sitemap'};
const hints = {
  inventory:'Browse the canonical URLs in the latest build. Expand a listing to see its search description and artwork. Links count other public pages pointing here.',
  games:'Play, guide and extra mode rows are grouped by game. Expand a title to compare its pages. Packet Trace is a separate activity under Pages.',
  pages:'Individual URLs from the selected export. Filter for pages outside the current sitemap to spot old links or redirects.',
  queries:'These are the search terms in this export. To see queries for one game, filter by its page in Search Console before exporting.',
  chart:'Search performance by date. Use a comparison export to see change across periods.',
  indexing:'Example URLs from Google’s indexing reports. Check the selected reason before taking action. An excluded internal game frame is expected.',
  issues:'Reasons Google reported for excluding pages. Open a reason in Search Console to export example URLs.',
};
const metricCols = [['clicks','Clicks'],['impressions','Impressions'],['ctr','CTR'],['position','Avg. position']];
const reports = new Map();
let site, pages, current, rows, filtered, columns, offset = 0, busy = false;
const size = 25;
function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function link(path, label) {
  // Only link to paths supplied by the build. Imported labels always remain text.
  const el = node('a',label);
  el.href = path;
  el.target = '_blank';
  el.rel = 'noopener noreferrer';
  return el;
}
function block(label, value) {
  const el = node('div');
  el.append(node('b',value),node('span',label));
  return el;
}
function options(target, pairs) {
  $(target).replaceChildren(...pairs.map(([value,label]) => new Option(label,value)));
}
function display(key, value) {
  if (value == null || value === '') return '—';
  if (key === 'position') return value.toFixed(1);
  if (key === 'ctr') return (value * 100).toFixed(2)+'%';
  if (key === 'delta' && value > 0) return '+' + fmt.format(value);
  return typeof value === 'number' ? fmt.format(value) : value;
}
function selected(key) {
  const entry = reports.get(key === 'games' ? 'pages' : key);
  return entry?.tables[entry.index];
}
function views() {
  $('views').replaceChildren();
  for (const [key,name] of Object.entries(names)) {
    if (key !== 'inventory' && key !== 'games' && !reports.has(key)) continue;
    const btn = node('button',name);
    btn.type = 'button';
    btn.setAttribute('aria-pressed',String(key === current));
    btn.onclick = () => { openView(key); $('views').querySelector('[aria-pressed=true]').focus({preventScroll:true}); };
    $('views').append(btn);
  }
}
function openView(key) {
  current = key;
  views();
  const table = selected(key);
  const variants = reports.get(key === 'games' ? 'pages' : key);
  $('version').hidden = !(variants?.tables.length > 1);
  if (!$('version').hidden) {
    options('dataset', variants.tables.map((t,i)=>[String(i),(i+1)+' · '+t.name+' ('+t.rows.length+' rows)']));
    $('dataset').selectedIndex = variants.index;
  }
  const performance = table && !['issues','indexing'].includes(key);
  const compare = performance && table.rows.some(r => r.previous);
  const canSuggest = performance && (key==='queries'||key==='pages'||key==='games');
  const filters = [['all','All rows']];
  let order = [['label','Name A–Z']];
  let help = hints[key] || 'Showing the selected table only. Totals cover the rows in this export.';
  if (key === 'inventory') {
    rows = site.pages.map(page => ({...page, page, label:page.title, images:page.images.length,
      type:kinds[page.kind], check:page.issues.join(' · ') || 'Passed'}));
    columns = [['label','Search listing'],['type','Section'],['inbound','Links in'],['images','Images'],['modified','Updated'],['check','Build checks']];
    filters.push(['warnings','Needs review']);
    order.push(['inbound','Fewest links'],['modified','Recently updated']);
  } else if (key === 'games') {
    rows = gameRows(site,table);
    if (!table) {
      help = 'Every arcade game has a playable page and a guide. Import Pages.csv to rank games by search activity.';
      const byGame = new Map();
      for (const p of site.pages) if (p.game) {
        const list = byGame.get(p.game) || [];
        list.push(p);
        byGame.set(p.game,list);
      }
      for (const g of rows) {
        const group = byGame.get(g.slug);
        g.routes = group.length;
        g.inbound = group.reduce((a,p)=>a+p.inbound,0);
        g.check = group.flatMap(p=>p.issues).join(' · ') || 'Passed';
      }
      columns = [['label','Arcade game'],['routes','URLs'],['inbound','Links in'],['check','Build checks']];
      order.push(['inbound','Fewest links']);
    } else filters.push(['missing','No row in export'],['present','In export']);
  } else {
    rows = table.rows.map(r=>({...r}));
    if (key === 'pages' || key === 'indexing') {
      for (const r of rows) {
        r.page = matchPage(r.label,pages);
        r.kind = r.page?.kind;
        r.type = kinds[r.kind] || 'Outside sitemap';
      }
      filters.push(['outside','Outside sitemap']);
    }
    if (key === 'indexing') {
      columns = [['label','URL'],['type','Section'],['reason','Reason'],['lastCrawled','Last crawl']];
      order.unshift(['lastCrawled','Last crawl']);
    }
    if (key === 'issues') {
      columns = [['label','Reason'],['pages','Pages'],['source','Source'],['validation','Validation']];
      order.unshift(['pages','Most pages']);
    }
  }
  if (performance) {
    columns = [['label',names[key]], ...metricCols];
    if (key === 'pages') columns.splice(1,0,['type','Section']);
    order = [['clicks','Most clicks'],['impressions','Most impressions'],['position','Best position'],['ctr','Highest CTR'],...order];
    if (key === 'chart') order.unshift(['date','Latest first']);
    if (compare) {
      columns.push(['previousClicks','Prior clicks'],['delta','Click change']);
      order.push(['delta','Largest gains'],['loss','Largest losses']);
      help += ' Change compares clicks in the first period with the second.';
    }
    if (canSuggest) {
      columns.push(['action','Review']);
      filters.push(['snippet','Review snippet'],['reach','Within reach'],['zero','Impressions without clicks']);
    }
    for (const r of rows) {
      if (r.previous) {
        r.previousClicks = r.previous.clicks;
        r.delta = r.clicks - r.previous.clicks;
        r.loss = r.delta;
      }
      if (canSuggest) r.action = r.clicks == null ? 'No row' : suggestion(r);
      if (key === 'chart') r.date = r.label;
    }
  }
  if (['inventory','pages','indexing'].includes(key)) filters.push(...Object.entries(kinds));
  $('legend').hidden = !performance;
  $('totals').hidden = !performance;
  $('heading').textContent = key === 'inventory' ? 'Sitemap checks' : key === 'games' ? (table ? 'Game performance' : 'Game coverage') : names[key];
  $('help').textContent = help;
  options('filter',filters);
  options('sort',order);
  $('scope').hidden = filters.length < 2;
  $('search').value = '';
  $('search').placeholder = key==='queries' ? 'Find a search term' : 'Filter these results';
  $('columns').replaceChildren();
  const tr = node('tr');
  for (const [k,title] of columns) {
    const th = node('th',title,textClass(k));
    th.scope = 'col';
    tr.append(th);
  }
  $('columns').append(tr);
  filterResults();
}
function textClass(k) {return ['check','type','reason','source','validation','action'].includes(k)?'text':'';}
function filterResults() {
  const needle = $('search').value.toLocaleLowerCase().trim();
  const filter = $('filter').value;
  const sort = $('sort').value;
  filtered = rows.filter(r => {
    if (needle && ![r.label,r.slug,r.page?.title,r.page?.path,r.page?.description,r.reason,r.type,r.check].some(s=>s?.toLocaleLowerCase().includes(needle))) return false;
    switch (filter) {
      case 'all':return true;
      case 'warnings':return r.issues.length > 0;
      case 'outside':return !r.page;
      case 'missing':return !r.sources.length;
      case 'present':return r.sources.length;
      case 'snippet':return r.action === 'Review snippet';
      case 'reach':return r.action === 'Within reach';
      case 'zero':return r.impressions > 0 && !r.clicks;
      default:return r.kind === filter;
    }
  });
  const direction = ['label','inbound','position','loss'].includes(sort)?1:-1;
  filtered.sort((a,b)=>{
    const x=a[sort], y=b[sort];
    if (x==null || y==null) return Number(x==null)-Number(y==null);
    return direction*(typeof x==='number'?x-y:x.localeCompare(y,'en-CA'));
  });
  if (!$('totals').hidden) {
    const metrics = summarize(filtered.filter(r=>r.clicks!=null));
    $('totals').replaceChildren(...metricCols.map(([k,title])=>block(title,display(k,metrics[k]))));
  } else $('totals').replaceChildren();
  offset = 0;
  draw();
}
function detail(first, label, content) {
  const el = node('details');
  el.append(node('summary',label),...content);
  first.append(el);
}
function labelCell(r) {
  const td = node('td');
  if (current === 'games') {
    td.append(node('strong',r.name));
    const links = node('div',null,'split');
    links.append(link(r.play,'Play'),link(r.guide,'Guide'));
    for (const page of site.pages) if(page.kind==='mode'&&page.game===r.slug) links.append(link(page.path,'Extra mode'));
    td.append(links);
    if (r.sources.length) detail(td,'Compare pages',r.sources.map(s=>node('p',kinds[s.page.kind]+' · '+s.label+' · '+fmt.format(s.clicks)+' clicks · '+fmt.format(s.impressions)+' impressions · '+display('ctr',s.ctr)+' CTR · position '+display('position',s.position))));
  } else if (r.page) {
    td.append(link(r.page.path,r.page.title),node('small',current==='inventory'?r.page.path:r.label));
    detail(td,'Search description',[node('p',r.page.description),...r.page.images.map((path,i)=>link(path,'Image '+(i+1)+' ↗ '))]);
  } else td.textContent=r.label;
  if (r.previous) detail(td,'Previous period',[node('p',metricCols.map(([key,title])=>title+' '+display(key,r.previous[key])).join(' · '))]);
  return td;
}
function draw() {
  const out = $('rows');
  out.replaceChildren();
  for (const r of filtered.slice(offset,offset+size)) {
    const tr=node('tr');
    tr.append(labelCell(r));
    for(const [k] of columns.slice(1)) {
      const td=node('td',display(k,r[k]),textClass(k));
      if ((k==='action'&&r[k]) || (k==='check'&&r[k]!=='Passed')) td.classList.add('note');
      tr.append(td);
    }
    out.append(tr);
  }
  const end = Math.min(offset+size, filtered.length);
  $('count').textContent = end ? (offset+1)+'–'+end+' of '+fmt.format(filtered.length) : 'No matching rows';
  $('prev').disabled = offset===0;
  $('next').disabled = end===filtered.length;
  $('save').disabled = !filtered.length;
}
function download() {
  let cols=columns.slice();
  if (current==='inventory') cols.push(['path','Path'],['description','Description']);
  if (current==='games') cols.push(['play','Play path'],['guide','Guide path']);
  if (cols.some(c=>c[0]==='delta')) cols.push(['previousImpressions','Prior impressions'],['previousCtr','Prior CTR'],['previousPosition','Prior position']);
  const body = [cols.map(c=>c[1]),...filtered.map(r=>cols.map(([key])=>{
    const val = key.startsWith('previous') ? r.previous?.[key[8].toLowerCase()+key.slice(9)] : r[key];
    return ['ctr','previousCtr'].includes(key) && val != null ? display('ctr',val) : val;
  }))];
  const url = URL.createObjectURL(new Blob(['\uFEFF'+body.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a = node('a');
  a.href = url;
  a.download = 'funapps-'+current+'.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function load(files) {
  if (busy || !site || !files.length) return;
  busy=true;
  $('files').disabled=true;
  $('clear').disabled=true;
  $('message').textContent='Reading reports in this tab…';
  try {
    const {reports:tables,errors}=await importFiles(files);
    const messages = errors.map(e=>e.name+' — '+e.message);
    const imported = new Map();
    for(const t of tables) {
      if(t.invalid) messages.push(t.name+' — '+t.invalid+' unreadable rows skipped.');
      if(t.excluded) messages.push(t.name+' — '+t.excluded+' off-site rows skipped.');
      if(!t.rows.length) { messages.push(t.name+' — No usable rows.');continue; }
      if(!imported.has(t.type)) imported.set(t.type,{tables:[],index:0});
      imported.get(t.type).tables.push(t);
    }
    for (const [key,value] of imported) reports.set(key,value);
    $('message').textContent=messages.join('\n');
    $('reports').hidden=!reports.size;
    if (reports.size) $('source').textContent='Loaded in this tab · '+[...reports].map(([key,v])=>names[key]+' ('+v.tables.length+')').join(' · ')+'. New imports replace matching tables. Multiple files of one type can be viewed separately.';
    if(imported.size) openView(imported.has('pages')?'games':imported.keys().next().value);
  } catch (e) {
    $('message').textContent='Could not read the file. '+e.message;
  } finally {
    $('files').value='';
    $('files').disabled=false;
    $('clear').disabled=false;
    busy=false;
  }
}
$('dataset').onchange=()=>{
  reports.get(current==='games'?'pages':current).index=$('dataset').selectedIndex;
  openView(current);
};
$('files').onchange=event=>load(event.target.files);
for (const type of ['dragover','drop','dragleave']) $('drop').addEventListener(type,e=>{
  e.preventDefault();
  $('drop').classList.toggle('drag',type==='dragover');
  if (type==='drop') load(e.dataTransfer.files);
});
$('search').oninput=filterResults;
$('filter').onchange=$('sort').onchange=filterResults;
$('save').onclick=download;
$('prev').onclick=()=>{offset=Math.max(0,offset-size);draw();};
$('next').onclick=()=>{if(offset+size<filtered.length)offset+=size;draw();};
$('clear').onclick=()=>{
  reports.clear();
  $('source').textContent=$('message').textContent='';
  $('dataset').replaceChildren();
  $('reports').hidden=true;
  $('legend').open=false;
  openView('inventory');
};
try {
  const response = await fetch('./inventory.json',{cache:'no-store'});
  if(!response.ok) throw Error();
  site = await response.json();
  pages = new Map(site.pages.map(p=>[p.path,p]));
  $('build').replaceChildren(block('Public URLs',site.pages.length),block('Games',site.games.length),
    block('Extra modes',site.pages.filter(p=>p.kind==='mode').length),block('Flagged pages',site.pages.filter(p=>p.issues.length).length));
  $('desk').hidden=false;
  $('files').disabled=false;
  openView('inventory');
} catch {
  $('build').textContent='Could not load the published sitemap checks. Reload to try again.';
}
