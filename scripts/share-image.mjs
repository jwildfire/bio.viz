// The link-share picture (#147): site/share.png, 1200 by 630 pixels, which a
// chat or a post shows for a link to any page of the site. Every page's head
// names it (site/shell.html), and the site build publishes it at share.png.
//
//   npm run share-image   # builds the site, then writes site/share.png
//
// The picture is a small card drawn by Chromium (Playwright's, already a dev
// dependency): the site's mark and wordmark, one sentence on what bio.viz is and
// the site's address on the left, and on the right a capture of the group
// comparison's trend tiles, taken here from the live demo of the site just
// built, on the synthetic study. The tiles ask R for nothing, so the capture
// needs neither R nor the network: the site is served on this machine, and
// every request for another host is refused, the stylesheet's web typefaces
// among them, so the card is set in the stylesheet's fallbacks.
//
// The PNG is committed. It is not a screenshot baseline and nothing compares it
// pixel by pixel: typefaces differ from one system to the next. The tests hold
// its format and size (tests/unit/site/shareImage.test.js).

import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { SHARE_IMAGE, SITE_URL } from './site-lib.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteDir = path.join(rootDir, '_site');
const output = path.join(rootDir, 'site', SHARE_IMAGE);

const WIDTH = 1200;
const HEIGHT = 630;
// The demo page's width for the capture, and how many tiles it shows: at this
// width the grid has three tiles a row, and three rows reach IL-6's, the
// biomarker the study was planted with.
const CAPTURE_WIDTH = 640;
const TILES = 9;

// The site's own colors, as safety.viz's stylesheet names them
// (site/vendor/safety.viz-site/site.css): the page's paper, its ink and rules,
// the links' accent, the brighter accent the header's top edge is drawn in, and
// the espresso of the header and the mark.
const COLOURS = {
  paper: '#faf6f1',
  ink: '#2a211b',
  rule: '#ece2d7',
  accent: '#c2410c',
  accentBright: '#f97316',
  espresso: '#271810'
};
// The stylesheet's typefaces, with the fallbacks it names: the web faces are
// not fetched.
const FACES = {
  sans: `'Instrument Sans', system-ui, -apple-system, sans-serif`,
  serif: `'Instrument Serif', Georgia, serif`,
  mono: `'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
};

// The site's mark: the icon every page's head carries (site/shell.html), an
// espresso square with three orange dots.
const MARK =
  `<svg viewBox="0 0 16 16" width="84" height="84" aria-hidden="true">` +
  `<rect width="16" height="16" rx="3" fill="${COLOURS.espresso}"/>` +
  `<circle cx="4.5" cy="10.5" r="1.6" fill="#f97316"/>` +
  `<circle cx="8" cy="6.5" r="1.6" fill="#fb923c"/>` +
  `<circle cx="11.5" cy="4" r="1.6" fill="#f97316"/></svg>`;

// What bio.viz is, from package.json's description, shortened to fit three
// lines.
const SENTENCE = 'Biomarker charts that compare groups, with every test computed by R.';

const ADDRESS = SITE_URL.replace(/^https:\/\//, '').replace(/\/$/, '');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.R': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8'
};

// The built site, served on this machine only, on a port the system picks.
function serve(dir) {
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const file = path.join(dir, decodeURIComponent(url.pathname));
    if (!file.startsWith(dir + path.sep) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'content-type': TYPES[path.extname(file)] || 'application/octet-stream'
    });
    response.end(readFileSync(file));
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

// The card's markup, with the capture of the chart as a data URL.
function cardHtml(capture) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  body {
    position: relative;
    background: ${COLOURS.paper};
    color: ${COLOURS.ink};
    font-family: ${FACES.sans};
    -webkit-font-smoothing: antialiased;
  }
  .band { position: absolute; top: 0; left: 0; right: 0; height: 10px; background: ${COLOURS.accentBright}; }
  .left {
    position: absolute; left: 56px; top: 74px; bottom: 56px; width: 432px;
    display: flex; flex-direction: column;
  }
  .brand { display: flex; align-items: center; gap: 22px; }
  .brand svg { flex: none; display: block; }
  .wordmark { font-family: ${FACES.serif}; font-size: 92px; line-height: 1; letter-spacing: -0.01em; }
  .sentence { margin-top: 40px; font-size: 32px; line-height: 1.3; color: ${COLOURS.ink}; }
  .address {
    margin-top: auto; font-family: ${FACES.mono}; font-size: 26px; color: ${COLOURS.accent};
  }
  .right {
    position: absolute; left: 528px; right: 56px; top: 74px; bottom: 56px;
    padding: 18px 22px;
    background: ${COLOURS.paper};
    border: 2px solid ${COLOURS.rule};
    border-radius: 20px;
    box-shadow: 0 10px 30px rgba(39, 24, 16, 0.08);
    overflow: hidden;
    display: flex; align-items: center; justify-content: center;
  }
  .right img { display: block; max-width: 100%; max-height: 100%; }
</style></head>
<body>
  <div class="band"></div>
  <div class="left">
    <div class="brand">${MARK}<span class="wordmark">bio.viz</span></div>
    <p class="sentence">${SENTENCE}</p>
    <p class="address">${ADDRESS}</p>
  </div>
  <div class="right"><img alt="" src="data:image/png;base64,${capture.toString('base64')}" /></div>
</body></html>`;
}

// Nothing leaves this machine: a context reaches only the site served here.
async function localContext(browser, origin, options) {
  const context = await browser.newContext(options);
  await context.route(
    (url) => url.origin !== origin,
    (route) => route.abort()
  );
  return context;
}

// The group comparison's trend tiles, as the live demo opens on them: the
// chart's title, its key and the first three rows of tiles, cut where the third
// row ends. The controls and the listing are left out, as the chart's own PNG
// leaves them out, and so is the caption over the tiles, which is too small to
// read in a thumbnail. Drawn at twice the pixels, so it stays sharp scaled down.
async function captureChart(browser, origin) {
  const context = await localContext(browser, origin, { deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.setViewportSize({ width: CAPTURE_WIDTH, height: 1000 });
  await page.goto(`${origin}/group-comparison/index.html`);
  await page.evaluate(() => window.BioVizDemo.ready);
  await page.addStyleTag({
    content: '.bv-no-picture, .bv-tile-caption { display: none !important; }'
  });
  const chart = page.locator('#chart .sv-main');
  const tiles = chart.locator('.bv-tile');
  await tiles.locator('canvas').first().waitFor();
  // Let Chart.js finish drawing.
  await page.waitForTimeout(500);
  const frame = await chart.boundingBox();
  const last = await tiles.nth(TILES - 1).boundingBox();
  // The page is not scrolled, so the boxes are where they are on the page.
  const capture = await page.screenshot({
    fullPage: true,
    clip: {
      x: frame.x,
      y: frame.y,
      width: frame.width,
      height: last.y + last.height + 8 - frame.y
    }
  });
  await context.close();
  return capture;
}

async function main() {
  if (!existsSync(path.join(siteDir, 'group-comparison/index.html'))) {
    throw new Error('_site/ has no group comparison demo: run `npm run site` first.');
  }
  const server = await serve(siteDir);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    const capture = await captureChart(browser, origin);
    const context = await localContext(browser, origin, { deviceScaleFactor: 1 });
    if (process.env.SHARE_IMAGE_CAPTURE) writeFileSync(process.env.SHARE_IMAGE_CAPTURE, capture);
    const page = await context.newPage();
    await page.setViewportSize({ width: WIDTH, height: HEIGHT });
    await page.setContent(cardHtml(capture), { waitUntil: 'load' });
    await page.screenshot({
      path: output,
      type: 'png',
      clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT }
    });
    console.log(
      `✓ Wrote site/${SHARE_IMAGE} (${statSync(output).size.toLocaleString('en-US')} bytes).`
    );
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

await main();
