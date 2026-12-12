// Browser canvas and Three.js must use the same UVs and transforms as the walking scene.
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { createWriteStream, createReadStream, existsSync } from 'node:fs';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, basename } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const dir = fileURLToPath(new URL('.', import.meta.url));
const project = resolve(dir, '../..');
const output = process.argv[2];
if (!output) throw new Error('Supply the output survey.glb path');
const tmp = await mkdtemp(join(tmpdir(), 'liuyun-survey-'));
const staticRoot = join(project, 'public', 'world');
const meshRoot = process.env.LIUYUN_GLTF_STAGING || join(staticRoot, 'blender');
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && url.pathname === '/survey-result') {
      await pipeline(req, createWriteStream(output)); res.end('ok'); return;
    }
    if (url.pathname === '/') { res.end('<!doctype html><title>Local courtyard survey</title>'); return; }
    const file = url.pathname === '/survey.js' ? join(tmp, 'survey.js') :
      url.pathname.startsWith('/world/blender/') ? join(meshRoot, basename(url.pathname)) :
      url.pathname.startsWith('/world/') ? join(staticRoot, basename(url.pathname)) : null;
    if (!file || !existsSync(file)) { res.writeHead(404).end(); return; }
    if (file.endsWith('.js')) res.setHeader('Content-Type','application/javascript');
    await pipeline(createReadStream(file), res);
  } catch (error) { if (!res.headersSent) res.writeHead(500); res.end(String(error)); }
});
let browser;
try {
  await build({entryPoints:[join(dir,'survey.ts')],bundle:true,format:'esm',outfile:join(tmp,'survey.js'),
    define:{'import.meta.env.BASE_URL':'"/"'}, logLevel:'warning'});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  browser = await chromium.launch({channel:'chrome', args:['--no-proxy-server']});
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + server.address().port);
  const result = await page.evaluate(async () => (await import('/survey.js')).capture());
  console.log(output, result);
} finally {
  if (browser) await browser.close();
  server.close();
  await rm(join(tmp, 'survey.js'), {force:true});
  await rmdir(tmp);
}
