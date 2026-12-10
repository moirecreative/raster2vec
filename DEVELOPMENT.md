# Developing Raster2Vec

For people who want to run the panel from its source code, change it, or build the installer. To just use it, see [Download and install](README.md#download-and-install).

## Run from the source code

Download or clone this repository, then:

1. Run `install.bat`. It copies the panel to `%APPDATA%\Adobe\CEP\extensions\raster2vec` and turns on PlayerDebugMode, which unsigned panels need.
2. Quit Illustrator completely, then open it again.
3. Open the panel from **Window > Extensions > Raster2Vec**.

`uninstall.bat` removes it.

Mac isn't supported yet. To try it on a Mac anyway, open Terminal in this folder and run the command below, then follow steps 2 and 3. It copies the panel to `~/Library/Application Support/Adobe/CEP/extensions/raster2vec` and turns on PlayerDebugMode. `sh uninstall.sh` removes it.

```bash
sh install.sh
```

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

The first one needs test images at `%TEMP%\r2v_fixture.png`, `r2v_mona.png` and `r2v_raph.png`, and writes pictures of each result to `%TEMP%\r2v_e2e`. Add `-CaseFile cases_doc.json` to draw the README's pictures from `tests\fixtures\caravaggio.jpg` (Caravaggio's *Saint Catherine of Alexandria*, public domain).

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
| `.github/images/` | The README's pictures. Not shipped. |
| `ref/` | Reference images. Kept locally and ignored by git, as most aren't ours. |
