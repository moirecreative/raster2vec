# Changelog

All notable changes to Raster2Vec are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Supported on Windows. Mac support below is in place but untested, so Mac isn't listed as supported yet.

### Added

- The About box says which Illustrator versions and platform the panel is for.
- Screenshots and a reviewer note with test steps for the Exchange listing, kept outside the public repository.
- **moiré studio** preset and **Follow the outline** pattern: stripes that run parallel to a letter's or shape's outline, as filled vector curves. Each letter is its own compound path.
- Letters and shapes as the source, in every tab: live text, outlined text, groups, filled shapes, or several selected objects together. Live text stays editable on the source layer, and several objects are grouped when you press Generate.
- Emoji on Mac, from the bundled Twemoji font. Windows keeps using Segoe UI Emoji, and falls back to Twemoji if Segoe is missing.
- `install.sh` and `uninstall.sh` for Mac.
- A credit in the panel when Twemoji emoji are used, because art made with them needs one if you publish it (CC BY 4.0).
- The moiré creative studio look: a band across the top with the M icon, the logo's cyan and magenta on accents, and the M as the panel's icon in Illustrator. Sliders, checkboxes, the progress bar and scrollbars are drawn by the panel, so they show the colours in Illustrator 2024.
- **Size** and **Spacing** on Spots, Mosaic and Flower of life. Size makes every shape bigger or smaller, Spacing changes only the distance between them, and a note gives the result on your image. They replace Resolution, Columns, Scale and the old Spacing in the panel. Those old values still work in saved presets.
- Side tabs with icons: one section of controls at a time, with Generate and the preview always in view. **All presets** is now the **Presets** side tab.
- An About box, from the **i** at the top right, with the logo, version, copyright, website and contact.
- A free licence for public release, in `LICENSE`: free for any use including commercial work, free to change and share, not for sale. The About box gives a one-line summary and shows the full text, and the installers and the ZXP now ship `LICENSE`.
- The README starts with **Download and install** for people who just want the panel. Running from source, tests, building and the file layout moved to `DEVELOPMENT.md`.
- A **Styles** section in the README: a picture of each look with what it does, the preset to pick and the settings to try. The pictures are in `.github/images`. The README opens with the moiré creative studio banner and uses the brand's gradient as section dividers, with badges for the version, Illustrator versions, platforms, licence, stars, downloads and last commit.
- Notes for an Adobe Exchange listing and for a later move to UXP, kept outside the public repository.

### Changed

- **moiré studio** is the default preset, and comes first in every list. The first time this version opens, the panel starts on it once. Your own presets are kept.
- moiré is written in lowercase everywhere in the panel, as in the logo.
- The extension ID is now `studio.moirecreative.raster2vec` (it was `com.r2v.panel`), and the bundle ID `studio.moirecreative.raster2vec.bundle`, before the first public release. Panel settings saved under the old ID start over once; your presets file is kept.
- The manifest names the bundle "Raster2Vec".
- The documentation's test image is now `tests/fixtures/caravaggio.jpg`, and `cases_doc.json` uses paths relative to the repository.
- Windows is the only supported platform listed in the README, the documentation, the About box and the Exchange listing draft, until Mac is tested.
- The manifest's Illustrator range is `[28.0,31.9]` (it was `[28.0,99.9]`): Adobe Exchange refuses a maximum above the newest Illustrator it knows. Raise it when Illustrator 32 ships.
- The ZXP's signature is now timestamped (`http://timestamp.digicert.com` by default), so it stays valid after the certificate expires. Building needs ZXPSignCmd 4.1.3 or later.
- The documentation's emoji pictures are redrawn with the bundled Twemoji font (CC BY 4.0, credited in the captions) instead of Windows' Segoe UI Emoji, and the Illustrator window screenshot is gone. The Illustrator tests now use Twemoji for emoji unless `R2V_EMOJI_FONT` says otherwise.

### Removed

- `ref/` (reference pictures, most of them not ours) and the stray `.rnd` file are no longer in the repository. `ref/` stays on disk and is ignored by git.

### Fixed

- Actions that used to do nothing now say why: saving presets when the presets file can't be written (and a damaged presets file is no longer overwritten), a font list Illustrator can't give, a preset with no name, placing saved guides or shapes with nothing selected, shapes deleted between selecting and generating, and the preview of a choice in the "Ask me" card.
- Spots with **Shape: Selected shape** and no usable shape now say that circles were drawn instead.
- "Too many objects selected" now gives the number and the limit (2,000), and what to do.
- File paths on Mac: the panel turned every `/` into `\`, which would have broken all its file access there.

## [1.0.0] - 2026-11-04

The first version, and the base for every later change. Earlier work isn't listed separately.

### Spots

- Halftone patterns where shape size follows the image's brightness.
- Your own shape, or a built-in one: circle, square, diamond, star, hexagon, triangle or line.
- Square, alternating and hex layouts, with scale, rotation, offsets and grid angle.
- Colour from one ink, two inks by tone, the image, or the shape's own colours.
- CMYK halftone: four screens at traditional print angles.
- Stipple: random dots whose density follows the image.
- moiré: a second screen, turned slightly.

### Lines

- Lines that follow your guide paths or a Blend, and get thicker where the image is dark.
- A prompt to pick a preset when no guides are selected.
- Presets: straight, waves, concentric, radial, spiral, zig-zag radial, follow the image, and flower of life.
- moiré and cross-hatching.
- Line colour from one ink, two inks by tone, or the image.
- Control over thickness, accuracy, smoothing, line ends and clipping.

### Mosaic

- One variant per grid cell, chosen by brightness, from your shapes, a group, or pictures.
- Emoji as vector art, read from the Windows Segoe UI Emoji font.
- Letters and text in any font: letters by brightness, or a paragraph running through the picture.
- Ramp order by position, stacking or measured darkness, with drag-to-reorder thumbnails.
- Built-in cells in one ink show tone through their size.
- Hex, square and brick layouts, with dithering, rotation and jitter.

### Panel

- 31 built-in presets, with miniatures always in view and a gallery of all of them.
- Your own presets can include guides and shapes, and can be exported and imported as files.
- Live preview with zoom, calculated in the background so the panel stays responsive.
- Contrast, brightness, gamma, blur, levels, invert and automatic tonal range.
- Dark and light themes that follow Illustrator.

### Output

- Symbols or expanded paths, with an Expand result button.
- RGB and CMYK documents, with process, spot and global swatches.
- Clip to the image's edge, and an optional background with a margin.
- The source image can move to a hidden layer, and comes back with Restore source.
- Regenerate by selecting a result, including after the file is reopened.
- Warnings and limits for very large jobs.

### Known limits

- The panel's emoji need Windows.
- Symbols are slow in Illustrator itself: 10,000 took about 2 minutes. Above 3,000 flat symbols, Auto draws paths instead.
- Saved guides and shapes store path data only: pictures can't be saved, and gradients keep their first colour.
- The installer is self-signed, with no timestamp.

[Unreleased]: #unreleased
[1.0.0]: #100---2026-11-04
