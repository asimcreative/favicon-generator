# Favicon Generator

[![CI](https://github.com/asimcreative/favicon-generator/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/favicon-generator/actions/workflows/ci.yml)

**Turn an image, a few letters or an emoji into a complete favicon set: PNG sizes, a multi-size `favicon.ico`, `site.webmanifest` and copy-ready `<link>` tags, zipped in your browser.**

No uploads, no sign-up, no tracking. Everything is drawn, encoded and zipped on your own device, and the page works offline once it has loaded.

**Live demo:** https://asimcreative.github.io/favicon-generator/

![Favicon Generator social preview](assets/og-image.png)

## Features

- **Text or emoji icons**: one to three characters (emoji sequences and flags count as one), five font styles, six weights, any text and background colour, with a contrast warning when letters would be hard to read at 16 px.
- **Image icons**: choose, drag and drop, or paste a PNG, JPG, SVG, WebP or GIF. Fit the whole image or fill and crop. SVGs stay sharp at every size.
- **Shapes**: square, rounded (adjustable corner radius) or circle, with optional transparent background. Content padding adapts so nothing touches round corners.
- **Clean downscaling**: one 512 px master is shrunk in halving steps, which keeps 16 and 32 px icons smooth instead of jagged.
- **Live previews**: large preview on a grid, light or dark backdrop, every size at real pixels, and light and dark browser tab mock-ups.
- **Every file you need**, each downloadable on its own or together as `favicon-set.zip`:

  | File | Size | Used by |
  | --- | --- | --- |
  | `favicon.ico` | 16, 32, 48 px | `/favicon.ico` requests, older browsers |
  | `favicon-16x16.png` | 16 px | Browser tabs and bookmarks |
  | `favicon-32x32.png` | 32 px | High-density tabs, taskbar |
  | `favicon-48x48.png` | 48 px | Windows site tiles, search results |
  | `apple-touch-icon.png` | 180 px | iPhone and iPad home screen (always an opaque square) |
  | `android-chrome-192x192.png` | 192 px | Android home screen, via the manifest |
  | `android-chrome-512x512.png` | 512 px | Install prompt and splash screen |
  | `site.webmanifest` | | Name, colours, display mode and icons |
  | `favicon-tags.html` | | The tags to paste into `<head>` |

- **Manifest and tags**: set the site name, short name, theme and splash colours, display mode and icon folder (root, sub-folder, relative path or CDN URL). Copy with one click.
- **Built from scratch, no libraries**: the ICO container, the ZIP writer (STORE method, CRC-32) and the PNG header reader are small, documented modules with unit tests.
- **Accessible**: keyboard friendly, visible focus, labelled controls, polite live announcements, reduced motion support, light and dark themes, works down to 360 px wide.

## How to use

1. Type a letter or pick an emoji, or switch to **Image** and choose, drop or paste a logo.
2. Adjust font, colours, padding and shape. Check the 16 px preview and the tab mock-ups.
3. Fill in your site name and, if the icons will not live at the site root, the icon folder.
4. Click **Download all (.zip)**, upload the files to your site and paste the tags into the `<head>` of every page:

```html
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#00dca0">
```

## Run locally

It is a static page with plain HTML, CSS and JavaScript modules. There is no build step and no runtime dependency.

```bash
git clone https://github.com/asimcreative/favicon-generator.git
cd favicon-generator
npx serve .
```

Open the address `serve` prints. Any static server works (`python -m http.server`, Laragon, nginx). Opening `index.html` straight from disk will not work, because browsers do not load JavaScript modules from `file://` URLs.

### Tests

The pure logic (CRC-32, ZIP writer, ICO writer, PNG reader, manifest and tags, colours, layout maths, text helpers) is covered by unit tests using Node's built-in test runner. Node 20 or newer, nothing to install:

```bash
npm test
```

The ZIP tests check the exact byte layout of local headers, the central directory and the end record, and also extract a produced archive with `unzip` or `bsdtar` when one is available. The ICO tests build real PNG files with `node:zlib` and check the header, the 16-byte directory entries and that every offset points at a PNG signature.

## Project structure

```
favicon-generator/
├── index.html            Page markup, SEO and Open Graph tags, how-to guide
├── css/style.css         All styles, dark and light themes
├── assets/
│   ├── favicon.svg       Icon for this page
│   └── og-image.png      Social preview image
├── js/
│   ├── main.js           Wires the page together
│   ├── lib/              Pure logic, no DOM, unit tested
│   │   ├── crc32.js      CRC-32 (IEEE) checksum
│   │   ├── zip.js        STORE-only ZIP writer
│   │   ├── png.js        PNG signature and IHDR reader
│   │   ├── ico.js        ICO container with embedded PNGs
│   │   ├── sizes.js      The files in a favicon set
│   │   ├── head.js       site.webmanifest and link tags
│   │   ├── color.js      Hex parsing and WCAG contrast
│   │   ├── geometry.js   Shapes, image fit, text sizing, downscale steps
│   │   ├── text.js       Grapheme limits, font strings, byte sizes
│   │   └── escape.js     HTML attribute escaping
│   └── ui/               Browser code: canvas, form, previews, downloads
└── tests/                node:test suites and small test helpers
```

## Browser support

Current Chrome, Edge, Firefox and Safari. The page uses canvas 2D, `toBlob`, `Intl.Segmenter` (with a fallback) and JavaScript modules.

## Contributing

Issues and pull requests are welcome.

1. Fork the repository and create a branch.
2. Keep the page dependency free and working without a build step.
3. Put new logic in `js/lib/` without DOM access and add tests in `tests/`.
4. Run `npm test` and check the page in a browser at desktop and 360 px widths, in both themes.
5. Open a pull request describing the change.

## License

[MIT](LICENSE) © 2026 Muhammad Asim Saleem

Built by [Muhammad Asim Saleem](https://www.asimsaleem.dev).
