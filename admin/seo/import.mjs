// Search Console exports stay in this tab. No network, storage or DOM access.
const FILE_LIMIT = 12 * 1024 * 1024;
const BATCH_LIMIT = 2 * FILE_LIMIT;
const ROW_LIMIT = 20000;
const MAX_FILES = 40;

function csv(text) {
  if (text.length > FILE_LIMIT) throw Error('Choose a CSV smaller than 12 MiB.');
  if (text.includes('\0')) throw Error('Export this report as CSV in Search Console.');
  text = text.replace(/^\uFEFF/, '').trimStart();
  // Use only unquoted delimiters in the header (comparison dates can contain commas).
  const header = text.split(/[\r\n]/, 1)[0].replace(/"[^"]*"/g, '');
  const delimiter = header.includes('\t') ? '\t' : header.includes(';') ? ';' : ',';
  const rows = [];
  let row = [], cell = '', quoted = false, ended = false;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? '\n';
    if (cell.length > 16384 || row.length >= 64) throw Error('A CSV field or row is too large.');
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else { quoted = false; ended = true; }
    } else if (ch === delimiter || ch === '\r' || ch === '\n') {
      row.push(cell.trim());
      cell = '';
      ended = false;
      if (ch !== delimiter) {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        if (row.some(Boolean)) rows.push(row);
        if (rows.length > ROW_LIMIT + 1) throw Error('Choose a CSV with up to 20,000 rows.');
        row = [];
      }
    } else if (ch === '"' && !cell && !ended) quoted = true;
    else if (ended && (ch === ' ' || ch === '\t')) continue;
    else if (ended || ch === '"') throw Error('Misplaced quote in the CSV. Export the report again.');
    else cell += ch;
  }
  if (quoted) throw Error('Incomplete quoted field. Choose the complete CSV.');
  if (!rows.length) throw Error('This CSV is empty.');
  return rows;
}

const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  .replace(/[^a-z0-9]+/g, ' ').trim();

function count(value) {
  if (!/^(?:\d+|\d{1,3}(?:[, \u00a0\u202f]\d{3})+)$/.test(value)) return null;
  const n = Number(value.replace(/\D/g, ''));
  return Number.isSafeInteger(n) ? n : null;
}

function position(value = '') {
  const n = Number(value.replace(',', '.'));
  return /^\d+(?:[.,]\d+)?$/.test(value) && n > 0 && Number.isFinite(n) ? n : null;
}

function metrics(row, columns, period) {
  const clicks = count(row[columns.clicks[period]]);
  const impressions = count(row[columns.impressions[period]]);
  if (clicks === null || impressions === null) return null;
  // Recompute CTR from counts so rounded, localized and absent percentages work alike.
  return {clicks, impressions, ctr:impressions ? clicks / impressions : null,
    position:impressions ? position(row[columns.position[period]]) : null};
}

function dimension(name) {
  if (/^(?:top )?pages?$|^url$|^(?:principales pages|pages principales|pages les plus populaires)$/.test(name)) return 'pages';
  if (/^(?:top )?(?:queries|query)$|^(?:principales )?requetes?(?: les plus (?:frequentes|populaires))?$/.test(name)) return 'queries';
  if (/^(date|day|jour|semaine|mois|week|month)$/.test(name)) return 'chart';
  if (/^(?:top )?(country|countries|pays)$/.test(name)) return 'countries';
  if (/^(?:top )?(device|devices|appareils?)$/.test(name)) return 'devices';
  if (/^(?:search appearance|apparence dans les resultats|apparence dans la recherche|apparence des resultats)/.test(name)) return 'appearance';
  return '';
}

function site(label) {
  let url;
  if (!/^https?:\/\//i.test(label) || /[\s\\]/.test(label)) return 'invalid';
  try { url = new URL(label); } catch { return 'invalid'; }
  if (url.username || url.password || url.port || !['funapps.ca','www.funapps.ca'].includes(url.hostname)) return 'excluded';
  return '';
}

function parseTable(text, name) {
  const rows = csv(text);
  const heads = rows.shift().map(normalize);
  const index = re => heads.findIndex(h => re.test(h));
  const find = re => heads.flatMap((h, i) => re.test(h) ? [i] : []);
  const reason = index(/^(?:reason|issue|raison|motif|probleme|cause)$/);
  const total = index(/^(?:pages|number of pages|nombre de pages)$/);
  const crawled = index(/^(?:last crawl(?:ed)?(?: date)?|derniere exploration|date de la derniere exploration)$/);
  const source = index(/^source$/);
  const validation = index(/^(?:validation|validation status|etat de la validation)$/);
  const result = {name, type:'', rows:[], invalid:0, excluded:0};

  // Google's coverage export separates the issue name from its affected URLs.
  if (/^(?:filter|filtre|property|propriete|parametre|metadata|metadonnees)$/.test(heads[0]) && /^(?:value|valeur)$/.test(heads[1])) {
    const issue = rows.find(([key]) => /^(?:issue|reason|probleme|raison|motif|cause)$/.test(normalize(key)));
    return {...result, type:'metadata', reason:issue?.[1] || ''};
  }
  const cols = {
    clicks:find(/\b(?:clicks|clics)\b/),
    impressions:find(/\bimpressions\b/),
    position:find(/\bposition\b/)
  };
  let labelIndex = heads.findIndex(dimension);
  if (reason >= 0 && total >= 0) {
    result.type = 'issues';
    labelIndex = reason;
  } else if (labelIndex >= 0 && dimension(heads[labelIndex]) === 'pages' && (crawled >= 0 || reason >= 0)) {
    result.type = 'indexing';
  } else if (labelIndex >= 0 && cols.clicks.length && cols.impressions.length) {
    result.type = dimension(heads[labelIndex]);
    // Comparison headers are paired by metric (for example, Last 28 days Clicks,
    // Previous 28 days Clicks). Preserve Google's order rather than summing periods.
    if (cols.clicks.length !== cols.impressions.length || cols.clicks.length > 2) {
      throw Error('The click and impression periods do not match. Export the report again.');
    }
  } else if (heads[0] === 'date' && index(/^(?:indexed|not indexed|indexees?|non indexees?|affected pages|pages concernees|pages|excluded|exclues?|valid)$/) >= 0) {
    // This is the daily indexing trend, separate from Performance → Chart.csv.
    return {...result, type:'metadata'};
  } else {
    throw Error('Choose a Performance CSV with clicks and impressions or a Page indexing table with reasons or URLs.');
  }

  for (const row of rows) {
    const label = row[labelIndex];
    if (!label || row.length !== heads.length) { result.invalid++; continue; }
    if (result.type === 'pages' || result.type === 'indexing') {
      const problem = site(label);
      if (problem) { result[problem]++; continue; }
    }
    if (result.type === 'issues') {
      const pages = count(row[total]);
      if (pages === null) { result.invalid++; continue; }
      result.rows.push({label, pages, source:row[source] || '', validation:row[validation] || ''});
    } else if (result.type === 'indexing') {
      result.rows.push({label, lastCrawled:row[crawled] || '', reason:row[reason] || ''});
    } else {
      if (result.type === 'chart' && heads[labelIndex] === 'date') {
        const date = new Date(label);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(label) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== label) {
          result.invalid++;
          continue;
        }
      }
      const current = metrics(row, cols, 0);
      const previous = cols.clicks.length === 2 && metrics(row, cols, 1);
      if (!current || previous === null) { result.invalid++; continue; }
      result.rows.push({label, ...current, ...(previous ? {previous} : {})});
    }
  }
  return result;
}

export function parseCsv(text, name = 'report.csv') {
  const report = parseTable(text, name);
  if (report.type === 'metadata') throw Error('Select the report tables alongside this metadata file.');
  return report;
}

// Only read named CSV entries, never extract files. Use central sizes so archives
// with data descriptors work. Enforce the output limits again while inflating.
function zipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = at => view.getUint16(at, true);
  const u32 = at => view.getUint32(at, true);
  const bad = () => { throw Error('Incomplete or unsupported ZIP. Extract the CSV files and select them directly.'); };
  let end = bytes.length - 22;
  const start = Math.max(0, end - 65535);
  while (end >= start && (u32(end) !== 0x06054b50 || end + 22 + u16(end+20) !== bytes.length)) end--;
  if (end < start || u32(end+4) !== 0 || u16(end+8) !== u16(end+10)) bad();
  const count = u16(end+10), entries = [];
  let at = u32(end+16), total = 0;
  if (count > 128 || at + u32(end+12) !== end) bad();
  for (let i = 0; i < count; i++) {
    if (at + 46 > end || u32(at) !== 0x02014b50) bad();
    const next = at + 46 + u16(at+28) + u16(at+30) + u16(at+32);
    if (next > end) bad();
    const path = new TextDecoder().decode(bytes.subarray(at+46, at+46+u16(at+28)));
    const name = path.split(/[\\/]/).pop();
    if (/\.csv$/i.test(name) && !name.startsWith('.') && !path.startsWith('__MACOSX/')) {
      const local = u32(at+42), method = u16(at+10), size = u32(at+24), length = u32(at+20);
      if (u16(at+8) & 1 || ![0,8].includes(method) || local + 30 > at || u32(local) !== 0x04034b50 ||
          u16(local+8) !== method || u16(local+6) & 1) bad();
      const offset = local + 30 + u16(local+26) + u16(local+28);
      if (offset + length > u32(end+16) || (method === 0 && size !== length)) bad();
      total += size;
      if (size > FILE_LIMIT || total > BATCH_LIMIT || entries.length >= MAX_FILES) {
        throw Error('ZIP exceeds 40 CSVs, 12 MiB per CSV or 24 MiB in total.');
      }
      entries.push({name, size, method, crc:u32(at+16), bytes:bytes.subarray(offset, offset+length)});
    }
    at = next;
  }
  if (at !== end) bad();
  if (!entries.length) throw Error('This ZIP contains no CSV files.');
  return entries;
}

function crc32(bytes) {
  let crc = -1;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}

async function extract(entry) {
  if (entry.method === undefined) return entry.bytes;
  let bytes = entry.bytes;
  if (entry.method === 8) {
    try {
      const out = new Uint8Array(entry.size);
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      let at = 0;
      for (;;) {
        const {value, done} = await reader.read();
        if (done) break;
        if (at + value.length > out.length) {
          await reader.cancel();
          throw Error();
        }
        out.set(value, at);
        at += value.length;
      }
      if (at !== out.length) throw Error();
      bytes = out;
    } catch {
      throw Error('Cannot unpack this ZIP in your browser. Extract it first and select the CSV files.');
    }
  }
  if (crc32(bytes) !== entry.crc) throw Error('This CSV failed the ZIP integrity check. Export the report again.');
  return bytes;
}

function decode(bytes) {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' :
    bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  try { return new TextDecoder(encoding, {fatal:true}).decode(bytes); }
  catch { throw Error('Use the original CSV in UTF-8 or UTF-16.'); }
}

export async function importFiles(fileList) {
  const reports = [], errors = [], files = Array.from(fileList);
  if (!files.length) return {reports, errors};
  if (files.length > MAX_FILES || files.reduce((n, file) => n + file.size, 0) > BATCH_LIMIT) {
    return {reports, errors:[{name:'Import', message:'Choose up to 40 files totalling 24 MiB or less.'}]};
  }
  let remaining = BATCH_LIMIT, rowsLeft = 100000, count = 0;
  const loose = [];
  function add(group) {
    const reasons = group.filter(r => r.type === 'metadata' && r.reason);
    for (const report of group) {
      if (report.type === 'metadata') continue;
      if (report.type === 'indexing' && reasons.length === 1) {
        for (const row of report.rows) row.reason ||= reasons[0].reason;
      }
      reports.push(report);
    }
  }
  for (const file of files) {
    const name = file.name;
    try {
      if (file.size > FILE_LIMIT) throw Error('Choose a file of 12 MiB or less.');
      if (!/\.(csv|zip)$/i.test(name)) throw Error('Choose CSV or ZIP files from Search Console.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const archive = /\.zip$/i.test(name);
      const entries = archive ? zipEntries(bytes) : [{name, bytes, size:bytes.length}];
      const group = archive ? [] : loose;
      for (const entry of entries) {
        if (++count > MAX_FILES || (remaining -= entry.size) < 0) {
          throw Error('Import up to 40 uncompressed CSV files totalling 24 MiB at a time.');
        }
        try {
          const report = parseTable(decode(await extract(entry)), entry.name);
          if (report.rows.length > rowsLeft) throw Error('Import up to 100,000 rows across all CSV files at a time.');
          rowsLeft -= report.rows.length;
          group.push(report);
        }
        catch (err) { errors.push({name:entry.name, message:err.message}); }
      }
      if (archive) {
        // Queries and countries have no domain column. Do not attribute another
        // site's data to FunApps when Pages.csv identifies that ZIP as unrelated.
        const urls = group.filter(r => ['pages','indexing'].includes(r.type));
        if (urls.some(r => r.excluded) && !urls.some(r => r.rows.length)) {
          throw Error('No URLs for funapps.ca in this ZIP. Export the funapps.ca property in Search Console.');
        }
        add(group);
      }
    } catch (err) { errors.push({name, message:err.message}); }
  }
  add(loose);
  if (!reports.length && !errors.length) {
    errors.push({name:'Import', message:'Select the Performance or Page indexing tables alongside the metadata.'});
  }
  return {reports, errors};
}
