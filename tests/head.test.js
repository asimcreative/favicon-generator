import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NAME, buildManifest, linkTags, manifestJson, normalizeBasePath } from '../js/lib/head.js';
import { escapeAttr } from '../js/lib/escape.js';
import { ICO_SIZES, MANIFEST_SIZES, PNG_ICONS, iconForSize } from '../js/lib/sizes.js';

test('the icon list covers every required size once', () => {
  assert.deepEqual(
    PNG_ICONS.map((icon) => icon.size),
    [16, 32, 48, 180, 192, 512],
  );
  assert.equal(new Set(PNG_ICONS.map((icon) => icon.file)).size, PNG_ICONS.length);
  for (const size of [...ICO_SIZES, ...MANIFEST_SIZES]) assert.ok(iconForSize(size), `missing ${size}`);
  assert.equal(PNG_ICONS.find((icon) => icon.size === 180)?.file, 'apple-touch-icon.png');
});

test('normalizeBasePath', () => {
  assert.equal(normalizeBasePath(''), '/');
  assert.equal(normalizeBasePath(undefined), '/');
  assert.equal(normalizeBasePath('/'), '/');
  assert.equal(normalizeBasePath('icons'), '/icons/');
  assert.equal(normalizeBasePath('/static/icons'), '/static/icons/');
  assert.equal(normalizeBasePath('  /a//b/ '), '/a/b/');
  assert.equal(normalizeBasePath('./'), './');
  assert.equal(normalizeBasePath('.'), './');
  assert.equal(normalizeBasePath('../assets'), '../assets/');
  assert.equal(normalizeBasePath('assets\\icons'), '/assets/icons/');
  assert.equal(normalizeBasePath('https://cdn.example.com//img'), 'https://cdn.example.com/img/');
  assert.equal(normalizeBasePath('//cdn.example.com'), '//cdn.example.com/');
  assert.equal(normalizeBasePath('/x"><script>'), '/xscript/');
  assert.equal(normalizeBasePath(' my icons '), '/my%20icons/');
  assert.equal(normalizeBasePath('/my%20icons'), '/my%20icons/');
  assert.equal(normalizeBasePath('/c#/what?'), '/c%23/what%3F/');
  assert.equal(normalizeBasePath('https://cdn.example.com/brand kit'), 'https://cdn.example.com/brand%20kit/');
});

test('buildManifest with defaults', () => {
  assert.deepEqual(buildManifest(), {
    name: DEFAULT_NAME,
    short_name: DEFAULT_NAME,
    icons: [
      { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    theme_color: '#ffffff',
    background_color: '#ffffff',
    display: 'standalone',
  });
});

test('buildManifest with options', () => {
  const manifest = buildManifest({
    name: '  Karachi Biryani House ',
    shortName: 'Biryani',
    themeColor: '#00A67D',
    backgroundColor: '030807',
    display: 'minimal-ui',
    basePath: 'icons',
  });
  assert.equal(manifest.name, 'Karachi Biryani House');
  assert.equal(manifest.short_name, 'Biryani');
  assert.equal(manifest.theme_color, '#00a67d');
  assert.equal(manifest.background_color, '#030807');
  assert.equal(manifest.display, 'minimal-ui');
  assert.equal(manifest.icons[0].src, '/icons/android-chrome-192x192.png');
});

test('buildManifest keeps icon paths relative to the manifest for relative folders', () => {
  for (const basePath of ['./icons', '../assets', '.']) {
    const manifest = buildManifest({ basePath });
    assert.deepEqual(manifest.icons.map((icon) => icon.src), ['android-chrome-192x192.png', 'android-chrome-512x512.png'], basePath);
    // The manifest and the icons share a folder, so each src must resolve to the icon next to the manifest.
    const manifestUrl = new URL(linkTags({ basePath }).match(/rel="manifest" href="([^"]+)"/)[1], 'https://example.com/blog/post/');
    const iconUrl = new URL(manifest.icons[0].src, manifestUrl);
    assert.equal(iconUrl.href, new URL(`${normalizeBasePath(basePath)}android-chrome-192x192.png`, 'https://example.com/blog/post/').href, basePath);
  }
  assert.equal(buildManifest({ basePath: 'https://cdn.example.com/brand' }).icons[0].src, 'https://cdn.example.com/brand/android-chrome-192x192.png');
});

test('invalid colours and display modes fall back', () => {
  const manifest = buildManifest({ themeColor: 'green', backgroundColor: '', display: 'kiosk' });
  assert.equal(manifest.theme_color, '#ffffff');
  assert.equal(manifest.background_color, '#ffffff');
  assert.equal(manifest.display, 'standalone');
  assert.equal(buildManifest({ themeColor: '#123' }).background_color, '#112233');
});

test('manifestJson is valid, pretty JSON ending in a newline', () => {
  const json = manifestJson({ name: 'Quote "test" & <tags>' });
  assert.ok(json.endsWith('}\n'));
  assert.ok(json.includes('\n  "name": '));
  assert.equal(JSON.parse(json).name, 'Quote "test" & <tags>');
});

test('linkTags with defaults', () => {
  assert.equal(
    linkTags({ themeColor: '#00a67d' }),
    [
      '<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">',
      '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
      '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
      '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
      '<link rel="manifest" href="/site.webmanifest">',
      '<meta name="theme-color" content="#00a67d">',
      '',
    ].join('\n'),
  );
});

test('linkTags uses the base path everywhere', () => {
  const tags = linkTags({ basePath: 'https://cdn.example.com/brand' });
  const hrefs = [...tags.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(hrefs.length, 5);
  for (const href of hrefs) assert.ok(href.startsWith('https://cdn.example.com/brand/'), href);
});

test('escapeAttr escapes markup and quotes', () => {
  assert.equal(escapeAttr(`"><script>alert('x')</script>&`), '&quot;&gt;&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;&amp;');
  assert.equal(escapeAttr(null), '');
  assert.equal(escapeAttr(16), '16');
});
