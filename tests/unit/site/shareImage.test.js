import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  SHARE_IMAGE,
  SHARE_IMAGE_URL,
  SITE_URL,
  pageUrl,
  renderShell
} from '../../../scripts/site-lib.mjs';

// The link-share picture and the tags that name it (#147). The picture is held
// by its header bytes, with no image library: a PNG's eight-byte signature,
// then the IHDR chunk, whose first eight bytes of data are the width and the
// height, big-endian.

const file = (relative) => fileURLToPath(new URL(`../../../${relative}`, import.meta.url));
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngHeader(bytes) {
  return {
    signature: [...bytes.subarray(0, 8)],
    chunk: bytes.subarray(12, 16).toString('ascii'),
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20)
  };
}

// The content of every meta tag in a page's head, by its property or name.
function metaTags(html) {
  const head = html.slice(0, html.indexOf('</head>'));
  const tags = {};
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/g)) {
    const key = /\b(?:property|name)="([^"]+)"/.exec(tag);
    const content = /\bcontent="([^"]*)"/.exec(tag);
    if (key && content) tags[key[1]] = content[1];
  }
  return tags;
}

const SHARE_TAGS = [
  'description',
  'og:type',
  'og:site_name',
  'og:title',
  'og:description',
  'og:url',
  'og:image',
  'og:image:width',
  'og:image:height',
  'og:image:alt',
  'twitter:card'
];

describe('link-share picture', () => {
  it('CORE-SITE-025: the committed picture is a PNG of exactly 1200 by 630 pixels and under 1 MB (#147)', () => {
    const picture = file(`site/${SHARE_IMAGE}`);
    const header = pngHeader(readFileSync(picture));
    expect(header.signature).toEqual(PNG_SIGNATURE);
    expect(header.chunk).toBe('IHDR');
    expect([header.width, header.height]).toEqual([1200, 630]);
    expect(statSync(picture).size).toBeLessThan(1024 * 1024);
  });

  it('CORE-SITE-025: the picture is made by a script, `npm run share-image`, that fetches nothing from another host (#147)', () => {
    const pkg = JSON.parse(readFileSync(file('package.json'), 'utf8'));
    expect(pkg.scripts['share-image']).toMatch(/node scripts\/share-image\.mjs/);
    const script = readFileSync(file('scripts/share-image.mjs'), 'utf8');
    // Every request for another host than the site it serves is refused.
    expect(script).toMatch(/url\.origin !== origin/);
    expect(script).toMatch(/route\.abort\(\)/);
  });

  it('CORE-SITE-026: the page shell gives a page every link-share tag, with its own title, description and address and the picture’s absolute address (#147)', () => {
    const shell = readFileSync(file('site/shell.html'), 'utf8');
    const html = renderShell({
      shell,
      title: 'Gallery · bio.viz',
      description: 'The charts in bio.viz & what proves them.',
      content: '<p>body</p>',
      root: '../',
      version: '0.0.0',
      page: 'gallery/index.html'
    });
    const tags = metaTags(html);
    expect(Object.keys(tags)).toEqual(expect.arrayContaining(SHARE_TAGS));
    expect(tags).toMatchObject({
      description: 'The charts in bio.viz &amp; what proves them.',
      'og:type': 'website',
      'og:site_name': 'bio.viz',
      'og:title': 'Gallery · bio.viz',
      'og:description': 'The charts in bio.viz &amp; what proves them.',
      'og:url': 'https://jwildfire.github.io/bio.viz/gallery/',
      'og:image': 'https://jwildfire.github.io/bio.viz/share.png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'twitter:card': 'summary_large_image'
    });
    expect(tags['og:image:alt'].length).toBeGreaterThan(20);
    expect(html).not.toMatch(/\{\{\w+\}\}/);
  });

  it('CORE-SITE-026: a page’s address is under the live site, a folder’s for an index page, and the picture’s ends in share.png (#147)', () => {
    expect(SITE_URL).toBe('https://jwildfire.github.io/bio.viz/');
    expect(SHARE_IMAGE_URL).toBe('https://jwildfire.github.io/bio.viz/share.png');
    expect(pageUrl('index.html')).toBe('https://jwildfire.github.io/bio.viz/');
    expect(pageUrl('r-check/index.html')).toBe('https://jwildfire.github.io/bio.viz/r-check/');
    expect(pageUrl('core/api.html')).toBe('https://jwildfire.github.io/bio.viz/core/api.html');
  });
});
