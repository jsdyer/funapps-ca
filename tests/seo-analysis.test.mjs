import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCsv} from '../admin/seo/import.mjs';
import {csvCell, gameRows, matchPage, suggestion, summarize} from '../admin/seo/analysis.mjs';

test('impression-weighted position, calculated CTR and incomplete values', () => {
  const rows = [{clicks:1, impressions:100, position:18}, {clicks:4, impressions:900, position:8},
    {clicks:5, impressions:1000, position:null}];
  assert.deepEqual(summarize(rows), {clicks:10, impressions:2000, ctr:.005, position:9});
  assert.deepEqual(summarize([]), {clicks:0, impressions:0, ctr:null, position:null});
  assert.equal(suggestion(summarize(rows)), 'Review snippet');
  assert.equal(suggestion(rows[0]), 'Within reach');
  assert.equal(suggestion({impressions:99, position:4, ctr:0}), '');
  assert.equal(suggestion({impressions:100, position:null, ctr:0}), '');
});

test('fold page aliases and bonus modes by game, preserving both periods and missing data', () => {
  const pages = ['/play/one/','/games/one/','/play/one/classic'].map(path => ({path,game:'one'}));
  const inventory = {games:[{slug:'one'}, {slug:'two'}], pages};
  const input = parseCsv('Top pages,Last Clicks,Previous Clicks,Last Impressions,Previous Impressions\n'+
    'https://www.funapps.ca/play/one/index.html?day=1,2,0,10,3\n'+
    'https://funapps.ca/games/one,3,1,15,2\n'+
    'https://funapps.ca/play/one/classic.html,5,6,15,5\n'+
    'https://funapps.ca/play/one/game.html,99,200,500,500\n'+
    'https://funapps.ca/?poster=one,33,44,555,555');
  const [one,two] = gameRows(inventory,input);
  assert.equal(one.sources.length,3);
  assert.equal(one.clicks,10);
  assert.equal(one.previous.clicks,7);
  assert.equal(one.ctr,.25);
  assert.equal(one.previous.ctr,.7);
  assert.equal(two.clicks,undefined);
  assert.equal(matchPage('https://funapps.ca/play/one/game.html',new Map(pages.map(p=>[p.path,p]))),undefined);
});

test('CSV values are quoted and spreadsheet formulas stay literal', () => {
  assert.equal(csvCell('1, "2"'), '"1, ""2"""');
  for (const value of ['=1+2', ' +1', '-1', '@a', '\t=1']) {
    assert.ok(csvCell(value).startsWith("\"'"));
  }
  assert.equal(csvCell(-30),'-30');
});
