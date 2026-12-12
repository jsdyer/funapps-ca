// Run with node --test tests/seo-import.test.mjs (Node 22+).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { importFiles, parseCsv } from '../admin/seo/import.mjs';

const page = 'https://funapps.ca/games/cabot-trail/';
const pages = 'Top pages,Clicks,Impressions,CTR,Position\r\n' + page + ',12,"1,200",1%,9.42';
const queries = 'Top queries,Clicks,Impressions,CTR,Position\r\n"game, ""coastal""",10,125,8%,3';
const file = (name, data) => new File([data], name);

test('Pages accepts BOM, quoted counts and alternate URLs without fetching them', () => {
  const report = parseCsv('\ufeff' + pages + '\r\nhttp://www.funapps.ca/?poster=cabot-trail,0,0,—,—', 'Pages.csv');
  assert.equal(report.type, 'pages');
  assert.deepEqual(report.rows[0], {label:page, clicks:12, impressions:1200, ctr:0.01, position:9.42});
  assert.equal(report.rows[1].ctr, null);
  assert.equal(report.rows[1].position, null);
});

test('French reports preserve accents and tolerate decimal commas and narrow spaces', () => {
  const report = parseCsv('Requêtes les plus fréquentes;Clics;Impressions;CTR;Position moyenne\nîle;6;1\u202f200;0,5%;3,11');
  assert.equal(report.type, 'queries');
  assert.deepEqual(report.rows[0], {label:'île', clicks:6, impressions:1200, ctr:0.005, position:3.11});
  assert.equal(parseCsv('Pages principales;Clics;Impressions\n' + page + ';0;14').type,'pages');
});

test('Comparison keeps two periods separate with derived percentages', () => {
  const fields = ['Clicks','Impressions','CTR','Position'].flatMap(k => ['Last 28 days ' + k,'Previous 28 days ' + k]);
  const report = parseCsv('Top pages,' + fields.join(',') + '\n' + page + ',4,0,120,4,3%,0%,7.65,30');
  assert.deepEqual(report.rows[0], {label:page, clicks:4, impressions:120, ctr:4/120, position:7.65,
    previous:{clicks:0, impressions:4, ctr:0, position:30}});
  assert.throws(() => parseCsv('Top pages,Clicks,Previous Clicks,Impressions'), /periods/);
});

test('Dimension reports allow shuffled columns and missing position', () => {
  for (const [name, type] of [['Date','chart'],['Country','countries'],['Appareil','devices'],
    ['Search appearance','appearance'],['Apparence dans les résultats de recherche','appearance']]) {
    const r = parseCsv('Impressions\t' + name + '\tClicks\n5\t2026-01-31\t0');
    assert.equal(r.type,type);
    assert.equal(r.rows[0].position,null);
  }
  assert.equal(parseCsv('Date,Clicks,Impressions\n2026-02-30,1,1').invalid,1);
});

test('Invalid metrics and unsupported domains are counted separately', () => {
  const labels = ['https://other.ca/','https://funapps.ca:8000/', 'https://funapps.ca.evil.invalid/', 'https://attacker@funapps.ca/'];
  const report = parseCsv(pages + labels.map(n => '\n' + n + ',1,3,33%,8').join('') +
    '\n' + page + ',-1,3,0%,3\nnot-a-url,0,2,0%,4\n' + page + ',1.5,2,0%,9');
  assert.equal(report.excluded,4);
  assert.equal(report.invalid,3);
  assert.equal(report.rows.length,1);
});

test('Indexing summaries and examples remain distinct', async () => {
  const {reports, errors} = await importFiles([
    file('Critical issues.csv', 'Reason,Source,Validation,Trend,Pages\nPage with redirect,Website,Started,,4'),
    file('Metadata.csv','Property,Value\nIssue,Page with redirect'),
    file('Table.csv', 'URL,Last crawled\n' + page + ',2026-12-01\nhttps://example.net/,2026-12-02'),
    file('Graphique.csv','Date,Pages concernées\n2026-12-02,5')
  ]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(reports.map(r=>r.type),['issues','indexing']);
  assert.deepEqual(reports[0].rows,[{label:'Page with redirect', source:'Website', validation:'Started', pages:4}]);
  assert.deepEqual(reports[1].rows,[{label:page, lastCrawled:'2026-12-01', reason:'Page with redirect'}]);
  assert.equal(reports[1].excluded,1);
});

test('Quoted multiline queries are data, malformed and oversized files do not block other imports', async () => {
  const {reports, errors} = await importFiles([
    file('unrelated.csv','Cat,Dog\n1,2'),
    file('broken.csv',queries + '\n"missing end'),
    file('huge.csv',queries + '\n' + 'a,1,1,100%,1\n'.repeat(20000)),
    file('Queries.csv',queries + '\n"<svg>\n&=1",4,5,80%,1'),
    file('Pages.csv',Buffer.from('\ufeff' + pages,'utf16le'))
  ]);
  assert.deepEqual(errors.map(e=>e.name),['unrelated.csv','broken.csv','huge.csv']);
  assert.equal(reports[0].rows[0].label,'game, "coastal"');
  assert.equal(reports[0].rows[1].label,'<svg>\n&=1');
  assert.equal(reports[1].rows[0].label,page);
});

// Construct a tiny standard ZIP so no real Search Console data enters the tests.
function zip(files, method = 8) {
  const data = [], directory = [];
  let offset = 0;
  for (const [name,text] of Object.entries(files)) {
    const raw = Buffer.from(text), body = method ? deflateRawSync(raw) : raw;
    const filename = Buffer.from(name), local = Buffer.alloc(30), central = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20,4);
    local.writeUInt16LE(method,8);
    local.writeUInt32LE(crc32(raw),14);
    local.writeUInt32LE(body.length,18);
    local.writeUInt32LE(raw.length,22);
    local.writeUInt16LE(filename.length,26);
    central.writeUInt32LE(0x02014b50);
    local.copy(central,6,4);
    central.writeUInt32LE(offset,42);
    data.push(local,filename,body);
    directory.push(central,filename);
    offset += local.length + filename.length + body.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(directory.length/2,8);
  end.writeUInt16LE(directory.length/2,10);
  end.writeUInt32LE(Buffer.concat(directory).length,12);
  end.writeUInt32LE(offset,16);
  return Buffer.concat([...data,...directory,end]);
}

test('The original ZIP imports report tables, ignores Filters.csv and non-CSV entries', async () => {
  for (const method of [0,8]) {
    const data = zip({'report/Pages.csv':pages,'Filters.csv':'Filter,Value\nSearch type,Web','Queries.csv':queries,'readme.txt':'ignored'},method);
    const {reports, errors} = await importFiles([file('Performance.zip',data)]);
    assert.deepEqual(errors, []);
    assert.deepEqual(reports.map(r => r.type), ['pages','queries']);
  }
});

test('Corrupt, oversized and unrelated ZIPs do not contribute reports', async () => {
  const data = zip({'Q.csv':queries},0);
  const huge = zip({'Q.csv':queries});
  huge.writeUInt32LE(13 * 1024 * 1024, huge.readUInt32LE(huge.length-6)+24);
  data[42] ^= 1;
  const {reports, errors} = await importFiles([
    file('truncated.zip',data.slice(0,19)),
    file('bad-crc.zip',data),
    file('huge.zip',huge),
    file('unrelated.zip',zip({'Pages.csv':pages.replace('funapps.ca','example.net'),'Queries.csv':queries}))
  ]);
  assert.deepEqual(reports,[]);
  assert.match(errors[0].message,/unsupported ZIP/);
  assert.match(errors[1].message,/integrity/);
  assert.match(errors[2].message,/12 MiB/);
  assert.match(errors[3].message,/funapps.ca/);
});
