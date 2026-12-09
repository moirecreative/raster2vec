<a href="https://moirecreative.studio"><img src="docs/images/banner.png" width="100%" alt="moiré creative studio"></a>

# Raster2Vec

<a href="https://github.com/moirecreative/raster2vec/blob/main/CHANGELOG.md"><img src="https://img.shields.io/github/package-json/v/moirecreative/raster2vec?label=version&color=0e7f96&style=flat-square&labelColor=000000" alt="Version"></a> <a href="#install-development"><img src="https://img.shields.io/badge/Illustrator-2024%2B-b72ba6?style=flat-square&labelColor=000000" alt="Adobe Illustrator 2024 and later"></a> <a href="#install-development"><img src="https://img.shields.io/badge/Windows-yes-0e7f96?style=flat-square&labelColor=000000" alt="Windows"></a> <a href="#install-development"><img src="https://img.shields.io/badge/Mac-untested%20beta-b72ba6?style=flat-square&labelColor=000000" alt="Mac: untested beta"></a> <a href="#license"><img src="https://img.shields.io/badge/license-free%20%C2%B7%20not%20for%20sale-0e7f96?style=flat-square&labelColor=000000" alt="Licence: free to use, not for sale"></a> <a href="https://github.com/moirecreative/raster2vec/stargazers"><img src="https://img.shields.io/github/stars/moirecreative/raster2vec?color=b72ba6&style=flat-square&labelColor=000000" alt="GitHub stars"></a> <a href="https://github.com/moirecreative/raster2vec/releases"><img src="https://img.shields.io/github/downloads/moirecreative/raster2vec/total?color=0e7f96&style=flat-square&labelColor=000000" alt="Downloads"></a> <a href="https://github.com/moirecreative/raster2vec/commits/main"><img src="https://img.shields.io/github/last-commit/moirecreative/raster2vec?color=b72ba6&style=flat-square&labelColor=000000" alt="Last commit"></a>

An Adobe Illustrator panel that turns a raster image into vector patterns: halftone spots, engraved lines and shape mosaics. For Illustrator 2024 (28.5) and later. Windows. Mac: untested beta.

Free from [moiré creative studio](https://moirecreative.studio), for any work including commercial work. See [License](#license).

<table>
<tr>
<td align="center" valign="top"><img src="docs/images/source.jpg" width="300" alt="A painting of a seated woman beside a wooden wheel."><br><sub><b>The picture you start with</b></sub></td>
<td align="center" valign="top"><img src="docs/images/engraving_waves.jpg" width="300" alt="The same painting drawn in navy wavy lines that thicken in the dark areas."><br><sub><b>What you get</b>: Engraving waves, every line an editable path</sub></td>
<td align="center" valign="top"><img src="docs/images/panel.jpg" width="170" alt="The Raster2Vec panel with the Engraving waves preset selected."><br><sub><b>The panel</b></sub></td>
</tr>
</table>

For an illustrated tour of what it can do, open [docs/raster2vec.html](docs/raster2vec.html), a single file that works offline. Changes are recorded in [CHANGELOG.md](CHANGELOG.md).

<img src="docs/images/brand_line.png" width="100%" height="4" alt="">

## Styles

Three tabs, 32 built-in presets, and your own shapes, guides, emoji or text on top. Every result is ordinary vector paths you can edit, recolour and scale. All pictures below were made from the same painting: Caravaggio's *Saint Catherine of Alexandria* (public domain).

### Spots: halftones

Shapes on a grid, bigger where the picture is darker.

<table>
<tr>
<td width="250" valign="top"><img src="docs/images/halftone_dots.jpg" width="240" alt="The painting as a black dot halftone on a 45 degree grid."></td>
<td valign="top">
<h4>Newspaper dots</h4>
<p>The classic halftone. Round black dots on a square grid turned 45°, bigger in the shadows and shrinking to nothing in the highlights. From a distance the dots blend back into the picture, like a printed newspaper photo.</p>
<p><sub><b>Preset:</b> Newspaper dots. <b>Try:</b> Size (Size and spacing side tab) for coarser or finer dots, Grid angle (More side tab), or a diamond or square shape. <b>Good for:</b> print, screen printing, pop-art posters.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/cmyk_halftone.jpg" width="240" alt="The painting as overlapping cyan, magenta, yellow and black dot screens."></td>
<td valign="top">
<h4>CMYK halftone</h4>
<p>Four dot screens, one per printing ink (cyan, magenta, yellow and black), each at its traditional print angle. Where they overlap they mix back into the full-colour picture, with the rosette pattern of real offset printing.</p>
<p><sub><b>Preset:</b> CMYK halftone, or Colour set to CMYK halftone on any Spots look. <b>Good for:</b> print-style colour artwork, risograph and screen-print separations.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/coloured_dots.jpg" width="240" alt="The painting as round dots in the image's own colours on a hex grid."></td>
<td valign="top">
<h4>Coloured dots</h4>
<p>Round dots on a hex grid, each one filled with the picture's own colour at that spot. Dot size still follows the tone, so the dark areas read as big dots and the light ones fade out.</p>
<p><sub><b>Preset:</b> Coloured dots. <b>Try:</b> Colour set to <b>Two inks by tone</b> for a duotone, or your own shape instead of a circle.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/stipple.jpg" width="240" alt="The painting as thousands of tiny random black dots."></td>
<td valign="top">
<h4>Stipple</h4>
<p>Thousands of small dots placed at random instead of on a grid. More dots gather where the picture is dark, like a hand-stippled pen drawing, with no visible grid lines.</p>
<p><sub><b>Preset:</b> Stipple, or Placement set to <b>Random (stipple)</b>. <b>Good for:</b> pen plotters, laser engraving and illustration.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/halftone_stars.jpg" width="240" alt="The painting as small blue-violet stars on an alternating grid."></td>
<td valign="top">
<h4>Halftone stars</h4>
<p>Any shape can be the halftone dot. Here it is the built-in star, on an alternating grid, in one ink. Select your own shape with the image and it is used instead: a logo, a heart, a letter.</p>
<p><sub><b>Preset:</b> Halftone stars. Built-in shapes: circle, square, diamond, star, hexagon, triangle and line. <b>Try:</b> Rotation in the Pattern side tab, or <b>Rotate by tone</b> in More.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/moire_dots.jpg" width="240" alt="The painting as two slightly rotated dot grids that form a checked interference pattern."></td>
<td valign="top">
<h4>moiré dots</h4>
<p>A second dot screen laid over the first, turned a few degrees. Where the two grids meet they make the shimmering interference pattern called moiré, over the picture.</p>
<p><sub><b>Preset:</b> moiré dots. <b>Try:</b> a smaller moiré angle (More side tab) for wide, slow bands, or a larger one for a tight checker.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/inverted_stars.jpg" width="240" alt="White stars over a dark violet background, brightest where the painting is light."></td>
<td valign="top">
<h4>Inverted, with a background</h4>
<p>Any look can be inverted, so shapes grow in the light areas instead of the dark ones. Add a background colour behind them and white shapes read like a negative or a night sky.</p>
<p><sub><b>Where:</b> Image side tab, Invert; Output side tab, Add a background and Clip to the image's edge.</sub></p>
</td>
</tr>
</table>

<img src="docs/images/brand_line.png" width="100%" height="4" alt="">

### Lines: engraving

Lines that get thicker where the picture is dark.

<table>
<tr>
<td width="250" valign="top"><img src="docs/images/engraving_waves.jpg" width="240" alt="The painting drawn in navy wavy lines that thicken in the dark areas."></td>
<td valign="top">
<h4>Engraving waves</h4>
<p>Parallel wavy lines that swell where the picture is dark and thin out in the light, like a banknote or an old copperplate engraving. Every line is a single editable path.</p>
<p><sub><b>Preset:</b> Engraving waves. Also <b>Banknote engraving</b> (finer, tighter waves), <b>Woodcut</b> (few, heavy straight lines) and <b>Vertical lines</b>. <b>Good for:</b> labels, packaging, laser engraving.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/own_guides.jpg" width="240" alt="The painting in wavy navy lines. Thin lines continue past the image's edges at top and bottom."></td>
<td valign="top">
<h4>Your own guides</h4>
<p>Draw two or more guide paths, or select a Blend, along with the image. The lines follow your curves from one guide to the next, so you decide the flow of the whole piece. Lines can run past the image's edges.</p>
<p><sub><b>How:</b> select the image and your guides, then Generate on the Lines tab. <b>Save as…</b> stores the guides in a preset so you can reuse the same flow on other pictures.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/spiral.jpg" width="240" alt="The painting as a single black spiral that swells in the dark areas."></td>
<td valign="top">
<h4>Spiral portrait</h4>
<p>One continuous line that spirals out from the centre, swelling in the shadows. It is a single path from start to finish.</p>
<p><sub><b>Preset:</b> Spiral portrait. Also <b>Concentric rings</b>, with separate circles. <b>Good for:</b> pen plotters and laser cutting, where one continuous line draws fastest.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/trippy_radial.jpg" width="240" alt="The painting as concentric zig-zag rings around a small empty centre."></td>
<td valign="top">
<h4>Trippy radial</h4>
<p>Zig-zag rings around a centre, thickening in the darks. The teeth make a vibrating, psychedelic pattern that still holds the portrait.</p>
<p><sub><b>Preset:</b> Trippy radial. <b>Try:</b> Teeth, Amplitude and Centre hole in the Pattern side tab.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/cross_hatch.jpg" width="240" alt="The painting in navy horizontal lines, crossed by a second direction in the shadows."></td>
<td valign="top">
<h4>Cross-hatch</h4>
<p>Horizontal lines everywhere, plus a second set at an angle only in the darkest areas, the way an artist cross-hatches shadows by hand.</p>
<p><sub><b>Preset:</b> Cross-hatch. <b>Try:</b> <b>Hatch from</b> in the Pattern side tab, which sets how dark an area must be before the second direction appears.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/stepped_lines.jpg" width="240" alt="The painting in horizontal black lines whose thickness changes in abrupt steps."></td>
<td valign="top">
<h4>Stepped lines</h4>
<p>Straight lines whose thickness jumps in hard steps instead of changing smoothly, with square ends. It gives a blocky, graphic, almost digital look.</p>
<p><sub><b>Preset:</b> Stepped lines. Low Accuracy and no Smoothing (Pattern side tab) make the steps; raise them for smooth lines.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/moire_lines.jpg" width="240" alt="The painting in horizontal lines with broad vertical interference bands."></td>
<td valign="top">
<h4>moiré lines</h4>
<p>Two sets of lines a few degrees apart. Where they cross they make broad moiré bands that ripple across the picture.</p>
<p><sub><b>Preset:</b> moiré lines. <b>Try:</b> a smaller moiré angle (Pattern side tab) for wider bands.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/follow_image.jpg" width="240" alt="Flowing navy lines that curve around the figure like contour lines, leaving the painting abstract."></td>
<td valign="top">
<h4>Follow the image</h4>
<p>Lines that bend around the shapes in the picture, like contour lines on a map. The result is more abstract than a likeness: a flowing, organic texture.</p>
<p><sub><b>Preset:</b> Follow the image. No guides needed. A little blur on the image (Image side tab) gives longer, calmer lines.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/flower_of_life.jpg" width="240" alt="The painting as a lattice of gold star petals on a dark red background."></td>
<td valign="top">
<h4>Flower of life</h4>
<p>A honeycomb of six-petalled flowers, gold on deep red. Each petal thickens where the picture is bright, so the figure appears through the lattice.</p>
<p><sub><b>Preset:</b> Flower of life. <b>Size</b> makes every flower bigger or smaller and <b>Spacing</b> sets the distance between them; a note gives the result, such as "7 flowers across, each about 71 pt".</sub></p>
</td>
</tr>
</table>

<img src="docs/images/brand_line.png" width="100%" height="4" alt="">

### Letters and shapes

<table>
<tr>
<td width="310" valign="top"><img src="docs/images/moire_studio_letters.jpg" width="300" alt="The word moiré drawn in nested black lines that follow each letter's outline."></td>
<td valign="top">
<h4>moiré studio</h4>
<p>Select live text, outlined letters or any filled shape: no image needed. The stripes run parallel to the outline, straight off the flat ends of each stroke, and each letter comes out as its own compound path.</p>
<p><sub><b>Preset:</b> moiré studio, the panel's default. <b>Lines per stroke</b> sets how many lines cross a stroke and <b>Line weight</b> how much of it is ink. Live text stays editable on the source layer.</sub></p>
</td>
</tr>
</table>

<img src="docs/images/brand_line.png" width="100%" height="4" alt="">

### Mosaic: one shape per cell

Each grid cell gets one variant from your ramp, chosen by brightness: your own shapes, built-in tiles, emoji or letters.

<table>
<tr>
<td width="250" valign="top"><img src="docs/images/emoji_mosaic.jpg" width="240" alt="The painting built from rows of emoji: eggplants in the shadows, goats in the light."></td>
<td valign="top">
<h4>Emoji mosaic</h4>
<p>One emoji per cell, chosen by brightness: here eggplants in the shadows, mushrooms and peaches in the midtones, pizza and goats in the light. Each emoji is real vector art read from the font, not a picture.</p>
<p><sub><b>Preset:</b> Emoji mosaic. Type your emoji lightest first, or choose <b>By darkness (measured)</b> to sort them. This picture uses the bundled Twemoji font (CC BY 4.0, credit it if you publish); on Windows the panel uses Segoe UI Emoji.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/hex_colour.jpg" width="240" alt="The painting as colour hexagons."></td>
<td valign="top">
<h4>Hex colour</h4>
<p>Hexagons filling the picture, each in the picture's own colour at that spot, like a tiled floor.</p>
<p><sub><b>Preset:</b> Hex colour. Also <b>Hex mosaic</b> in one ink and <b>Brick pattern</b>.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/colour_pixels.jpg" width="240" alt="The painting as colour squares, like large pixels."></td>
<td valign="top">
<h4>Colour pixels</h4>
<p>Square cells in the picture's colours: a vector pixel-art version that stays sharp at any size.</p>
<p><sub><b>Preset:</b> Colour pixels. Raise Size for bigger, fewer pixels.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/text_portrait.jpg" width="240" alt="The painting made of the repeated word moiré in black."></td>
<td valign="top">
<h4>Text portrait</h4>
<p>Your text runs through the picture in reading order, line after line, with bigger letters where it is dark. A name, a quote or a whole paragraph becomes the portrait.</p>
<p><sub><b>Preset:</b> Text portrait. Any installed font. Letters become outlines.</sub></p>
</td>
</tr>
<tr>
<td width="250" valign="top"><img src="docs/images/letter_shading.jpg" width="240" alt="The painting shaded with the characters period, colon, plus, asterisk, hash and at sign."></td>
<td valign="top">
<h4>Letter shading and ASCII art</h4>
<p>Each cell gets a character from your list by brightness, light to dark: here <code>.:+*#@</code>. It is ASCII art, but as clean vector outlines.</p>
<p><sub><b>Presets:</b> Letter shading, ASCII art (a longer list in Courier) and Dithered letters.</sub></p>
</td>
</tr>
</table>

<img src="docs/images/brand_line.png" width="100%" height="4" alt="">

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
| `docs/` | The illustrated document, the README pictures (`docs/images`), the Exchange listing draft and UXP notes. Not shipped. |
| `ref/` | Reference images. Kept locally and ignored by git, as most aren't ours. |

<img src="docs/images/brand_line.png" width="100%" height="4" alt="">

## License

Raster2Vec is free, under its own licence in [LICENSE](LICENSE). In short:

- Use it for anything, including commercial work. Artwork you make with it is entirely yours, and needs no credit.
- Change it and share it, or your changed version, as long as it's free of charge.
- Don't sell it or a changed version, charge for access to it, or put it in a paid product.
- Every copy keeps the licence, the notice "© 2026 moiré creative studio", and the "Created by moiré creative studio" credit with the link to moirecreative.studio in the panel's About box.
- It comes as is, with no warranty, and the authors aren't liable for any damage.

The bundled Twemoji font has its own licence (CC BY 4.0, see [fonts/README.md](fonts/README.md)), and so does Adobe's `js/lib/CSInterface.js`.

Created by moiré creative studio. © 2026. [moirecreative.studio](http://moirecreative.studio/), moirecreativestudio26@gmail.com
