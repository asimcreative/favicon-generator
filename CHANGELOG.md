# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## Unreleased

### Fixed

- A file size just under 1 MB, such as 1,048,575 bytes, was shown as `1024 KB` instead of `1 MB`.

## 1.0.1 - 2026-12-21

### Fixed

- An icon folder with a space in its name, such as `my icons`, lost the space, so the tags and manifest pointed at `/myicons/`. Spaces, `?` and `#` are now percent-encoded (`/my%20icons/`).
- Leaving the theme or splash colour field with an unfinished value such as `#12345` put the last valid colour back in the field, but the tags, the manifest and the zip kept `#ffffff`. They now match the field again.
- With a relative icon folder such as `./icons`, `site.webmanifest` now lists the icons by file name. Browsers resolve manifest icon paths against the manifest's own URL, so the old `./icons/...` paths pointed at `icons/icons/...` and the home screen icons failed to load.

## 1.0.0 - 2026-12-16

### Added

- Text and emoji favicons with font, weight, text colour, background colour, transparency, padding and square, rounded or circle shapes.
- Image favicons from a file picker, drag and drop or paste, with fit or fill and crop. SVGs are treated as resolution independent.
- Contrast warning for hard-to-read text and a resolution hint for small images.
- 512 px master with stepped downscaling to 16, 32, 48, 180, 192 and 512 px.
- Large preview with grid, light and dark backdrops, real-size strip and browser tab mock-ups.
- Multi-size `favicon.ico` (16, 32, 48 px) built from embedded PNG images.
- `site.webmanifest` and copy-ready `<link>` tags with site name, short name, theme and splash colours, display mode and icon folder.
- Download each file on its own or the full set as a STORE-only zip.
- How-to guide, FAQ, Open Graph and structured data.
- Light and dark themes, keyboard support, live announcements and reduced motion support.
- Unit tests for CRC-32, the zip writer, the ICO writer, the PNG reader, the manifest and tags, colours, layout maths and text helpers.
