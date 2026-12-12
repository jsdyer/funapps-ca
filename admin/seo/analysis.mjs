// Keep separate exports and periods separate. A page row and a query row can describe the same click.
export function summarize(rows) {
  let clicks = 0, impressions = 0, rankWeight = 0, weighted = 0;
  for (const row of rows) {
    clicks += row.clicks;
    impressions += row.impressions;
    if (Number.isFinite(row.position)) {
      weighted += row.position * row.impressions;
      rankWeight += row.impressions;
    }
  }
  return {clicks, impressions, ctr:impressions ? clicks / impressions : null,
    position:rankWeight ? weighted / rankWeight : null};
}

export function suggestion(row) {
  if (row.impressions < 100 || row.position == null) return '';
  if (row.position <= 10 && row.ctr < 0.02) return 'Review snippet';
  if (row.position > 10 && row.position <= 20) return 'Within reach';
  return '';
}

export function matchPage(label, pages) {
  const url = new URL(label);
  const path = url.pathname.replace(/\/index\.html$/, '/');
  return pages.get(path) || pages.get(path + '/') || pages.get(path.replace(/(?:\.html|\/)$/, ''));
}

export function gameRows(inventory, report) {
  const groups = new Map(inventory.games.map(g => [g.slug, {...g, kind:'game',label:g.name, sources:[]}]));
  const pages = new Map(inventory.pages.map(p => [p.path,p]));
  if (report) {
    for (const row of report.rows) {
      const page = matchPage(row.label, pages);
      if (page?.game) groups.get(page.game).sources.push({...row, page});
    }
  }
  return Array.from(groups.values(), game => {
    const metrics = game.sources.length ? summarize(game.sources) : {};
    if (game.sources[0]?.previous) metrics.previous = summarize(game.sources.map(s => s.previous));
    return {...game, ...metrics};
  });
}

// CSV quoting alone does not prevent a spreadsheet from interpreting a query as a formula.
export function csvCell(value) {
  if (typeof value === 'number') return String(value);
  let text = String(value ?? '');
  if (/^[\s\u200b\ufeff]*[=+@-]|^[\t\r\n]/u.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
