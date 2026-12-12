/* Optional editorial tool. Netlify serves the finished cards without a browser dependency. */
const {chromium} = require('playwright');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {mkdirSync} = require('node:fs');
const {games} = require('../site.config.json');
const lines = require('./share-lines.json');

async function render() {
  const only = new Set(process.argv.slice(2));
  const selected = only.size > 0;
  const output = resolve(__dirname, '../art/share');
  mkdirSync(output, {recursive:true});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1200,height:630}});
    await page.goto(pathToFileURL(resolve(__dirname,'share-card.html')).href);
    for (const {name,slug,published} of games) {
      if (published===false || (selected && !only.has(slug))) continue;
      if (!lines[slug]) throw Error('Missing poster copy for '+slug);
      const size = await page.evaluate(g=>compose(g),{name,slug,line:lines[slug]});
      await page.screenshot({path:resolve(output,slug+'.jpg'),quality:86});
      console.log(slug, size);
      only.delete(slug);
    }
    if (only.size) throw Error('Unknown titles '+[...only].join(', '));
  } finally { await browser.close(); }
}
render().catch(error=>{console.error(error);process.exitCode=1;});
