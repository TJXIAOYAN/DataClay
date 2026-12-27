# DataClay

**[Try DataClay online →](https://tjxiaoyan.github.io/DataClay/)** · [简体中文](README.zh-CN.md) · [MIT](LICENSE) · [Sample CSV](sample.csv) · [Tests](mesh-test.cjs)

**Turn a voice, a photo or a date into a 3D vessel.** Explore seven examples, adjust the shape and export a color 3MF. No installation, account or printer required.

<p align="center">
  <a href="https://tjxiaoyan.github.io/DataClay/"><img src="./DataClay-QR.png" width="164" height="164" alt="Open DataClay online"></a><br>
  Scan with your phone or tap the QR code to open DataClay.
</p>

![Four rotating vessels made from synthetic surf, a sunset illustration, a birthday and daily step counts. The highlighted band moves from the base to the rim.](demo.gif)

## Try it

Use the [live demo](https://tjxiaoyan.github.io/DataClay/) or download [index.html](index.html) and open it in a modern browser for offline use.

1. Start in **Audio**. Record a whisper, a pause and a louder phrase, then play it back. Or play the synthetic surf example without enabling the mic.
2. In **Photo**, drop in a sunset. Try **Invert brightness** to change the silhouette while keeping the same colors.
3. In **Date**, pick a birthday and export a color 3MF. Keep the date and switch to Anniversary for a companion piece with a complementary profile.

Drag to orbit and hover over the chart to match a sample to its height. The preview, chart and drawing pad support arrow keys. Each tab remembers its inputs and settings until the page is refreshed or closed. Resetting the shape keeps the current input. Processing happens in your browser. DataClay makes no network requests.

## Seven inputs

| Mode | Input | How the profile is made |
| --- | --- | --- |
| Audio | Record up to 60 seconds or load a file up to 32 MB | Accents widen the vessel and pauses narrow it. Longer recordings use up to 104 intervals to shape the body. The timeline summarizes them in 52 bars |
| Photo | Choose or drop an image up to 32 MB. Try JPEG, PNG or WebP | Brightness in 52 horizontal bands controls the radius. Seven sampled colors form a gradient from foot to rim |
| Text | Type a name, phrase or emoji up to 240 Unicode code points after NFC normalization | Character values and order modulate waves along the body. The characters are not engraved |
| Date | Choose Birthday or Anniversary and enter a calendar date | Year, month and day set the waveform and palette. The two occasions give complementary curves for the same date |
| Draw | Trace either side of the center line | Distance to the axis sets the radius. Use up/down to choose a level and left/right to change its radius. Undo, smooth or straighten the line |
| Git | Paste commit dates or load a text file up to 5 MB | Weekly counts over the 364 days ending on the latest date are log-scaled and normalized |
| CSV | Paste cells or load a table, then select a numeric column | Rows run from base to rim. Gaps are filled and values resampled into 52 bands. Higher values widen the profile |

### Capture and files

Only pressing **Record** requests mic access. The meter, chart and mesh update as you speak. **Stop recording** keeps the take. Capture ends automatically at 60 seconds. Play back the result or use **Save WAV** to keep a mono recording. Cancel, press Escape, change modes or hide the page to release the mic and discard an unfinished take. If local files cannot use the mic, try HTTPS or localhost and check the site permission.

Audio and image decoding depend on your browser. Silent files and fully transparent images leave the previous model intact. The audio demo uses 8.32 seconds of synthesized surf. The photo demo uses a generated sunset illustration. Photo mode creates an abstract vessel from light and color, without reconstructing a depicted object.

### CSV and Git

The [sample table](sample.csv) has 35 days of simulated steps, focus minutes and pages read. Commas, semicolons and tabs work, with or without a header. Use a decimal point and at least two numeric values per candidate column. Interior gaps are interpolated linearly. Leading and trailing gaps take the nearest valid value. Limits are 5 MB, 200,000 rows, 256 columns and one million cells. UTF-8 is recommended.

Run the following inside a local repository and paste the results in **Git**.

```sh
git log --no-merges --format=%cs
```

Each committer date represents one commit. The command includes non-merge commits reachable from the current revision. Add `--author="Your Name"` to filter by author. The bundled histories are simulated.

## Color and exports

**Palette** offers 16 solids, 16 gradients, custom solids and custom two-color blends. **Reverse** swaps the base and rim colors.

- **Color 3MF** stores a millimeter mesh, colors at triangle corners and a 480 × 480 PNG thumbnail. The [Materials and Properties extension](https://github.com/3MFConsortium/spec_materials/blob/master/3MF%20Materials%20Extension.md) lets each triangle reference a color group via `p1`, `p2` and `p3`. Compatible readers can interpolate the colors. Some slicers show only the geometry. Check the [3MF compatibility matrix](https://3mf.io/compatibility-matrix/). Printer profiles, filament assignments and slicing instructions are separate.
- **Binary STL** stores geometry only, with coordinates in millimeters. The lip, inner wall and floor close the mesh of the open vessel.
- **PNG** captures the shaded preview, dimensions and a chart. Model and image exports omit source files, filenames, raw dates and entered phrases.

These digital designs have not been physically printed or tested for water retention. Inspect the scale, overhangs, base and wall paths in your slicer. Steep sketches may need smoothing.

## Develop

The standalone [index.html](index.html) contains all application code and can be served from the repository root on GitHub Pages. Search for `photoProfile`, `dateProfile`, `parseCSV`, `makeMesh`, `paint` or `export3MF` to explore the implementation.

Run the dependency-free checks with a recent Node.js version.

```sh
node mesh-test.cjs
node mesh-test.cjs path/to/model.stl
```

The default tests exercise input mappings, leap days, image orientation, CSV interpolation, 3MF color indices, triangle area, closed edge pairs, winding and positive signed volume. File arguments check binary STL only. The tests cannot certify the absence of self-intersections or guarantee printability.

