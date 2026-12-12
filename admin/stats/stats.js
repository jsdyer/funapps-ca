(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const cloud = 'https://api.umami.is/v1';
  const labels = {views:'Game views', inputs:'First inputs', engaged:'30 sec+', launches:'Play clicks', shares:'Shares'};
  const fmt = n => n.toLocaleString('en-CA');
  const element = (name, text) => {
    const el = document.createElement(name);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const message = text => { $('feedback').textContent = text; };
  let base, websiteId, games, featured, report, active;

  async function configure() {
    const get = async url => {
      const response = await fetch(url, {cache:'no-store', redirect:'error', credentials:'omit'});
      if (!response.ok) throw Error();
      return response.json();
    };
    const settings = await get('./settings.json');
    if (!settings.websiteId) {
      $('setup').hidden = false;
      return;
    }
    const api = new URL(settings.api);
    if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(settings.websiteId)
      || api.protocol !== 'https:' || api.username || api.password || api.hash || api.search
      || (api.href !== cloud && api.pathname !== '/api')) throw Error();
    // The production build fixes the API origin. URL and form parameters cannot change it.
    base = api.href;
    websiteId = settings.websiteId;
    ({games, featured} = await get('/arcade/games.json'));
    $('destination').textContent = api.host;
    $('open').href = base === cloud ? 'https://cloud.umami.is/' : api.origin;
    $('free-plan').hidden = $('paid-plan').hidden = base !== cloud;
    $('access').hidden = false;
  }

  async function query(key, days, signal) {
    const endAt = Date.now(), startAt = endAt - days * 86400000;
    const endpoint = base + '/websites/' + websiteId + '/';
    // Umami Cloud's wildcard CORS policy allows its custom key header. A
    // self-hosted server must explicitly allow the Authorization header.
    let bearer = base !== cloud;
    const read = async (path, params = {}) => {
      const url = endpoint + path + '?' + new URLSearchParams({startAt, endAt, ...params});
      const request = () => fetch(url, {
        signal, credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', cache:'no-store',
        headers: bearer ? {Authorization:'Bearer ' + key} : {'x-umami-api-key': key}
      });
      let response = await request();
      if (!bearer && path === 'stats' && response.status === 401) {
        bearer = true;
        response = await request();
      }
      if (!response.ok) throw Error(String(response.status));
      return response.json();
    };
    const stats = await read('stats');
    const events = event => read('event-data/values', {event, eventName:event, propertyName:'game'});
    const [views, inputs, engaged, launches, shares] = await Promise.all([
      read('metrics', {type:'path', search:'/play/', limit:100, eventType:1}),
      events('game-interaction'), events('game-engaged'), events('game-launch'), events('game-share')
    ]);
    return {endAt, startAt, days, visitors:stats.visitors?.value ?? stats.visitors,
      data:{views, inputs, engaged, launches, shares}};
  }

  function summarise({endAt, startAt, days, visitors, data}) {
    const valid = n => Number.isSafeInteger(n) && n >= 0;
    if (!valid(visitors)) throw Error('format');
    const bySlug = new Map(games.map(game => [game.slug, {
      ...game, views:0, inputs:0, engaged:0, shares:0, launches:0
    }]));
    const limited = new Set();
    const totals = {visitors};
    for (const [field, rows] of Object.entries(data)) {
      if (!Array.isArray(rows)) throw Error('format');
      totals[field] = 0;
      let received = 0;
      for (const row of rows) {
        const count = Number(row.total ?? row.y);
        if (!valid(count)) throw Error('format');
        received += count;
        const slug = field === 'views' ? /^\/play\/([a-z0-9-]+)\/?$/.exec(row.x)?.[1] : row.value;
        if (!bySlug.has(slug)) continue;
        bySlug.get(slug)[field] += count;
        totals[field] += count;
      }
      if (rows.length >= 100 || Number(rows[0]?.grandTotal) > received) limited.add(labels[field]);
    }
    const entries = [...bySlug.values()].filter(g => g.views + g.inputs + g.engaged + g.launches + g.shares);
    return {startAt, endAt, days, entries, totals, limited};
  }

  // Import aggregate page rows only. Ignore all other columns, including event
  // and visitor data. Recognise quoted separators and spreadsheet pastes.
  function localViews(text) {
    if (!text.trim()) throw Error('Paste a list or choose a file first.');
    if (text.length > 500000) throw Error('Use a smaller list or file, up to 500 KB.');
    const lines = text.split(/\r\n?|\n/).map(x => x.trim()).filter(Boolean);
    const separator = ['\t',';',','].find(d => lines[0].includes(d)
      && !(d === ',' && /^[^,\s]+\s+[\d,]+$/.test(lines[0])));
    function cells(line) {
      if (!separator) return line.split(/\s+/);
      let field = '', quoted = false;
      const fields = [];
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '"') {
          if (quoted && line[i+1] === '"') {field += '"'; i++;}
          else quoted = !quoted;
        } else if (!quoted && line[i] === separator) {
          fields.push(field.trim());
          field = '';
        } else field += line[i];
      }
      if (quoted) throw Error('Check the quotation marks in the file.');
      fields.push(field.trim());
      return fields;
    }
    const headers = cells(lines[0]).map(x => x.toLowerCase().replace(/[\s_-]/g,''));
    let path = headers.findIndex(x => /^(pages?|urls?|paths?|pathname|urlpath|pagepath|pageurl|x)$/.test(x));
    let views = headers.findIndex(x => /^(pageviews?|views?|count|total|y)$/.test(x));
    const named = path !== -1 || views !== -1;
    if (named) {
      if (path < 0 || views < 0) throw Error('Use a Pages column and a Views column. Visitor counts measure something different.');
      lines.shift();
    } else {
      path = 0;
      views = 1;
    }
    const bySlug = new Map(games.map(game => [game.slug, {...game,views:0}]));
    const included = new Set();
    let skipped = 0, duplicates = 0, total = 0;
    for (let i = 0; i < lines.length; i++) {
      const row = cells(lines[i]);
      if (!separator && row.length === 1 && /^[\d,]+$/.test(lines[i+1])) row.push(lines[++i]);
      const slug = /^(?:https?:\/\/(?:www\.)?funapps\.ca)?\/play\/([a-z0-9-]+)\/?(?:[?#].*)?$/i.exec(row[path])?.[1];
      if (!bySlug.has(slug)) {skipped++; continue;}
      const raw = !separator && views === 1 && row.length > 2 ? row.slice(1).join(' ') : row[views];
      if (!/^(?:\d+|\d{1,3}(?:[,\u00a0\u202f ]\d{3})+)$/.test(raw)
          || (separator && row.length > (named ? headers.length : 2))) {
        throw Error('Check the view counts. Use whole numbers and quote counts containing commas in CSV files.');
      }
      const count = Number(raw.replace(/\D/g,''));
      total += count;
      if (!Number.isSafeInteger(total)) throw Error('The view counts are too large to add accurately.');
      if (included.has(slug)) duplicates++;
      included.add(slug);
      bySlug.get(slug).views += count;
    }
    if (!included.size) throw Error('No current game pages matched. Include each /play/ path with its view count.');
    const entries = [...included].map(slug => bySlug.get(slug));
    return {local:true, entries, skipped, duplicates, totals:{views:total}};
  }

  async function importViews() {
    if (active) return;
    const request = new AbortController();
    active = request;
    $('rank').disabled = true;
    $('api-key').value = '';
    $('problem').textContent = '';
    message('');
    try {
      const file = $('file').files[0];
      if (file?.size > 500000) throw Error('Choose a CSV or TSV file up to 500 KB.');
      const text = file ? await file.text() : $('pages').value;
      if (active !== request) return;
      report = localViews(text);
      $('pages').value = $('file').value = '';
      display();
    } catch (error) {
      if (active === request) $('problem').textContent = error instanceof DOMException ?
        'Could not open the selected file. Try pasting the rows instead.' : error.message;
    } finally {
      if (active === request) active = null;
      $('rank').disabled = false;
    }
  }

  function metric(label, count) {
    const div = element('div');
    div.append(element('dt',label), element('dd',fmt(count)));
    return div;
  }

  function rank() {
    if (!report) return;
    const field = $('order').value;
    const results = $('results');
    results.replaceChildren();
    const sorted = report.entries.slice().sort((a,b) =>
      b[field] - a[field] || b.views - a.views || a.name.localeCompare(b.name,'en-CA'));
    $('empty').hidden = !!sorted.length;
    $('notes').textContent = sorted.length + ' of ' + games.length +
      (report.local ? ' current games in this list.' : ' current games with activity.') + ' ★ Featured now.';
    sorted.forEach((game, index) => {
      const li = element('li'), title = element('div'), link = element('a', game.name);
      title.className = 'title';
      title.append(element('b',index+1));
      if (!report.local) {
        const image = new Image();
        image.alt = '';
        image.loading = 'lazy';
        image.src = '/art/' + game.slug + '.webp';
        title.append(image);
      }
      link.href = '/play/' + game.slug + '/';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (featured.includes(game.slug)) {
        const star = element('em',' ★');
        star.setAttribute('aria-label','Featured');
        link.append(star);
      }
      title.append(link);
      const figures = element('dl');
      for (const [key,label] of Object.entries(labels)) {
        if (report.local && key !== 'views') continue;
        const item = metric(label,game[key]);
        if (key === field) item.className = 'ranked';
        figures.append(item);
      }
      li.append(title,figures);
      results.append(li);
    });
  }

  function display() {
    const {startAt,endAt,days,totals,limited} = report;
    $('report').classList.toggle('local', !!report.local);
    $('definitions').hidden = $('sort').hidden = !!report.local;
    if (report.local) {
      $('range').textContent = 'Imported views';
      $('interval').textContent = 'Includes only the pages and date range you supplied. Reloads count as views.';
      $('totals').replaceChildren(metric('Total game views',totals.views));
      const notes = [];
      if (report.skipped) notes.push('Rows outside the game list skipped · ' + fmt(report.skipped));
      if (report.duplicates) notes.push('Repeated game rows added together · ' + fmt(report.duplicates));
      $('warning').textContent = notes.join('. ');
      $('warning').hidden = !notes.length;
    } else {
      $('range').textContent = days === 1 ? 'Last 24 hours' : 'Last ' + days + ' days';
      const format = new Intl.DateTimeFormat('en-CA',{dateStyle:'medium',timeStyle:'short'});
      $('interval').textContent = format.format(startAt) + ' to ' + format.format(endAt) + ' · Local time';
      $('totals').replaceChildren(metric('Site visitors',totals.visitors),
        ...Object.entries(labels).map(([key,label]) => metric(label,totals[key])));
      $('warning').hidden = !limited.size;
      $('warning').textContent = [...limited].join(' and ') + ' may be incomplete. Umami returns up to 100 rows per metric.';
    }
    $('order').value = totals.inputs ? 'inputs' : 'views';
    rank();
    $('report').hidden = false;
    $('pages').value = $('file').value = '';
    $('access').hidden = true;
    $('clear').focus();
  }

  async function load() {
    const key = $('api-key').value.trim();
    $('api-key').value = '';
    if (active) return;
    $('problem').textContent = '';
    if (!key) {
      message('Enter an Umami API key to load this report.');
      $('api-key').focus();
      return;
    }
    const request = new AbortController();
    active = request;
    const timer = setTimeout(() => request.abort(), 25000);
    $('load').disabled = $('period').disabled = $('api-key').disabled = true;
    message('Reading the FunApps totals from Umami…');
    try {
      const result = await query(key, Number($('period').value), request.signal);
      if (active !== request) return;
      report = summarise(result);
      display();
      message('');
    } catch (error) {
      if (active !== request) return;
      request.abort();
      const reasons = {
        401:'Check that the key is valid and has access to this website.',
        403:'The key needs permission to read this website’s traffic and events.',
        404:'Check the Umami website ID and API address.',
        429:'Umami’s request limit was reached. Wait a minute and try again.',
        format:'The response format wasn’t recognised. Check the report in Umami.'
      };
      message(reasons[error.message] || 'Couldn’t read Umami. Check your connection, API access and browser permissions, or open the report in Umami.');
    } finally {
      clearTimeout(timer);
      if (active === request) {
        active = null;
        $('load').disabled = $('period').disabled = $('api-key').disabled = false;
      }
    }
  }

  function clear() {
    active?.abort();
    active = report = null;
    $('file').value = $('pages').value = $('problem').textContent = '';
    $('rank').disabled = false;
    $('api-key').value = '';
    $('load').disabled = $('period').disabled = $('api-key').disabled = false;
    $('report').hidden = true;
    for (const name of ['totals','results','range','interval','notes','warning']) $(name).replaceChildren();
    if (games) {
      $('access').hidden = false;
      message('');
    }
  }

  $('api-key').addEventListener('keydown', event => { if (event.key === 'Enter') load(); });
  $('load').addEventListener('click',load);
  $('order').addEventListener('change',rank);
  $('file').addEventListener('change',() => { if ($('file').files.length) $('pages').value = ''; });
  $('pages').addEventListener('input',() => { $('file').value = ''; });
  $('rank').addEventListener('click',importViews);
  $('clear').addEventListener('click',() => {
    const local = report?.local;
    clear();
    $(local ? 'pages' : 'period').focus();
  });
  window.addEventListener('pagehide',clear);
  configure().catch(() => message('The report settings could not be loaded. Refresh or check the published setup.'));
})();
