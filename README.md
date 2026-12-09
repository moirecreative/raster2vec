# Raster2Vec

An Adobe Illustrator panel that turns a raster image into vector patterns: halftone spots, engraved lines and shape mosaics. For Illustrator 2024 (28.5) and later. Windows. Mac: untested beta.

Free from [moiré creative studio](https://moirecreative.studio), for any work including commercial work. See [License](#license).

For an illustrated tour of what it can do, open [docs/raster2vec.html](docs/raster2vec.html), a single file that works offline. Changes are recorded in [CHANGELOG.md](CHANGELOG.md).

## Install (development)

1. Run `install.bat`. It copies the panel to `%APPDATA%\Adobe\CEP\extensions\raster2vec` and turns on PlayerDebugMode, which unsigned panels need.
2. Quit Illustrator completely, then open it again.
3. Open the panel from **Window > Extensions > Raster2Vec**.

`uninstall.bat` removes it.

Mac: untested beta. On a Mac, open Terminal in this folder and run the command below, then follow steps 2 and 3. It copies the panel to `~/Library/Application Support/Adobe/CEP/extensions/raster2vec` and turns on PlayerDebugMode. `sh uninstall.sh` removes it.

```bash
sh install.sh
```

## Using it

Select a placed or embedded image, or letters or shapes, then press **Generate**. Without an image, the letters or shapes are the source: live text, outlined text, a group, a filled shape, or several objects together. What else you select depends on the tab:

| Tab | Also select | Result |
|---|---|---|
| **Spots** | One shape (optional) | Your shape, or a built-in one, on a grid. Darker areas get bigger shapes. |
| **Lines** | 2 or more guide paths, or a Blend. With nothing selected, the panel asks you to pick a preset. | Lines that follow the guides, thicker where the image is dark. |
| **Mosaic** | Your ramp: several shapes, or one group holding them | One variant per grid cell, chosen by brightness. The first variant is for the lightest areas. |

- **moiré studio:** the Lines preset for the studio's stripes. Select letters or a shape (or an image of a black shape on a light background) and pick it. Lines run parallel to the outline, straight off flat stroke ends, and the lines fill the whole shape, including wide junctions. It's the preset the panel starts on, and first in every list. In the **Size and spacing** side tab, **Lines per stroke** sets how many lines cross a stroke and **Line weight** how much of that is ink. Even line counts put a gap down each stroke's middle, and odd counts put a line there. In the **Pattern** side tab, **Smoothness** sets how softly lines round the bends, **Let lines run off flat stroke ends** can be turned off so they wrap around instead, and **Clean rough edges** smooths traced or hand-drawn sources.
- **Side tabs:** the icons down the left show one section of controls at a time: Presets, Size and spacing, Pattern, Image, Colour, Output and More. Generate and the preview stay in view.
- **Size and Spacing:** on Spots, Mosaic (including emoji and letters) and Flower of life, in the **Size and spacing** side tab. **Size** makes every shape bigger or smaller, and fewer or more of them fit. **Spacing** changes only the distance between them: above 100% moves them apart, and below 100% lets them overlap. A note under the controls gives the result, such as "7 flowers across, each about 71.4 pt". 100% is the size and spacing the preset was designed with.
- **Presets:** miniatures of the current tab's presets are always in view at the top of the panel, and picking one switches to its tab. The **Presets** side tab shows every one, with Save as, Delete, Reset, Export and Import. **Save as…** also stores any guides or shapes you have selected, so the preset works on its own later, and **Place on artboard** puts them back as editable paths. Your presets are kept in a file, and **Export…** and **Import…** move them between computers.
- **Emoji mosaics:** on the Mosaic tab, set **Ramp from** to **Emoji**, or use the **Emoji mosaic** preset, then type emoji lightest first. They're read as vectors from the Windows Segoe UI Emoji font. Macs have no vector emoji font, so they use the bundled Twemoji font, as does Windows if Segoe is missing. Twemoji looks different and has slightly fewer emoji, and art made with it needs a credit if you publish it (CC BY 4.0, see [fonts/README.md](fonts/README.md)).
- **Letters and text:** on the Mosaic tab, set **Ramp from** to **Letters and text** and pick a font. **Paragraph through the picture** runs your text through the grid in reading order, with bigger letters where the image is dark. **Letters by brightness** picks a letter per cell from your list, lightest first, like ASCII art. Letters become outlines, not editable text. The **Text portrait** and **Letter shading** presets are good starting points.
- **Regenerate:** select a result and press Generate. It replaces that result, using the same image and shapes.
- **Source image:** by default the image moves to a hidden, locked **R2V Source** layer. **Restore source** puts it back. To keep it visible, change **Source image** under Output.
- **Undo:** Ctrl+Z removes one result in a single step. The exception is a symbol job above 3,000 objects, which is drawn in chunks and takes several steps. Generating with **Replace the previous result** on also replaces that result.
- **Size limits:** you get a warning above 30,000 paths or 5,000 symbols. Above 150,000 paths or 30,000 symbols the panel asks you to lower the resolution or raise the limits. Illustrator takes about 5 ms per symbol and slows as they add up (10,000 took about 2 minutes), so on **Auto** a job over 3,000 symbols using plain flat art is drawn as paths, which is far faster.
- **Looks to try:**
  - **Spots:** **CMYK halftone** (four screens at print angles), **Stipple** (random dots), **moiré dots**.
  - **Lines:** **Flower of life** (a honeycomb of gold star petals on a dark background, each petal thickening where the image is bright), **moiré lines**, **Cross-hatch** (a second direction only in the darks), **Follow the image** (lines that follow its shapes, no guides needed).
  - **Mosaic:** set **Ramp order** to **By darkness (measured)** to have your shapes sorted for you. Pictures can't be measured, so they keep their position order.
- **Output options:** **Clip to the image's edge** masks the result, and **Add a background** puts a colour behind it.

The panel adds a small `r2vid:` tag to the note of the image and shapes it uses (Window > Attributes). It's how a result finds them again after the file is reopened, and any note you wrote is kept.

## Development

No build step, and no dependencies at runtime. Node is only needed for tests.

```bash
npm test
```

```bash
node tools/render.js tests/fixtures/face.png spots > out.svg
```

To test the panel layout in a browser, serve the repository root and open `index.html`. `tools/devhost.js` then stands in for Illustrator (`?art=none|guides|ramp`, `?theme=light`, `?doc=CMYK`).

To test against the real Illustrator through COM, close all documents and run these. They refuse to start if a document is open, and close only the documents they create.

```powershell
pwsh tools/e2e/run.ps1
```

```powershell
pwsh tools/e2e/flow.ps1
```

The first one needs test images at `%TEMP%\r2v_fixture.png`, `r2v_mona.png` and `r2v_raph.png`, and writes pictures of each result to `%TEMP%\r2v_e2e`. Add `-CaseFile cases_doc.json` to draw the results shown in the documentation from `tests\fixtures\caravaggio.jpg` (Caravaggio's *Saint Catherine of Alexandria*, public domain).

`tools/e2e/shapes.ps1` tests letters and shapes as the source, from generating through restoring. `tools/e2e/harden.ps1` runs the edge cases (odd images, locked layers, inks, fonts), and `revert.ps1` and `revert2.ps1` cover generating again after a revert. The hardening run needs Pillow, to make its test images.

With the panel open, Chrome DevTools connects at `http://localhost:8088`.

## Release

Run `build\build.ps1` to make `build\raster2vec.zxp`. It holds only what the panel needs (`assets`, `css`, `CSXS`, `fonts`, `icons`, `js`, `jsx`, `index.html` and `LICENSE`), not `.debug`, `tests`, `tools`, `docs` or `ref`. It needs Adobe's `ZXPSignCmd.exe` 4.1.3 or later in `build\tools` (from [Adobe-CEP/CEP-Resources](https://github.com/Adobe-CEP/CEP-Resources/tree/master/ZXPSignCMD/4.1.3/x64); 4.1.103 crashes when timestamping, and `build\tools` isn't in git). It timestamps the signature with `http://timestamp.digicert.com`, so the package keeps working after the certificate expires; set `TSA` to use another server, or `TSA=none` to skip it. It creates a self-signed certificate in `build\cert` the first time. Keep that folder, as updates should use the same certificate. For a company certificate, set `CERT` and `CERTPASS` and run `build\zxp.bat`.

## Layout

| Path | Contents |
|---|---|
| `jsx/host.jsx` | Everything that talks to Illustrator (ExtendScript) |
| `js/engine/` | Image processing and geometry. No Illustrator or browser dependency. |
| `js/panel/` | The panel: settings, preview, Generate flow |
| `assets/` | The studio's logo and M icon, used by the panel's band and About box |
| `fonts/` | The bundled emoji font and its licence |
| `tests/`, `tools/` | Unit tests, renderer, Illustrator tests. Not shipped. |
| `docs/` | The illustrated document, the Exchange listing draft and UXP notes. Not shipped. |
| `ref/` | Reference images. Kept locally and ignored by git, as most aren't ours. |

## License

Raster2Vec is free, under its own licence in [LICENSE](LICENSE). In short:

- Use it for anything, including commercial work. Artwork you make with it is entirely yours, and needs no credit.
- Change it and share it, or your changed version, as long as it's free of charge.
- Don't sell it or a changed version, charge for access to it, or put it in a paid product.
- Every copy keeps the licence, the notice "© 2026 moiré creative studio", and the "Created by moiré creative studio" credit with the link to moirecreative.studio in the panel's About box.
- It comes as is, with no warranty, and the authors aren't liable for any damage.

The bundled Twemoji font has its own licence (CC BY 4.0, see [fonts/README.md](fonts/README.md)), and so does Adobe's `js/lib/CSInterface.js`.

Created by moiré creative studio. © 2026. [moirecreative.studio](http://moirecreative.studio/), moirecreativestudio26@gmail.com
