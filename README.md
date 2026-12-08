# Project website

Static page for *Learning Eye-in-Hand RGB-D Pick-and-Pour with Transparent Labware in Simulation*
(Intro to Robotics final project, Duke University). Live at https://tianweibao.github.io/intro2robo_project_website/

Plain HTML, CSS and JavaScript: no build step.
Fonts (Newsreader, Source Sans 3) come from Google Fonts and the 3D part viewer loads three.js from jsDelivr;
everything else is served from this folder.

```
index.html             the page
css/site.css           styles
js/site.js             video readout, episode viewer, gallery autoplay, part tabs, nav
js/charts.js           SVG charts from assets/data/results.json
js/stl-viewer.js       three.js STL viewer (ES module)
assets/video/          sim episode clips (H.264, 50 fps), real-robot clips (real_slot*, 4× speed) and poster frames
assets/scrub/slot2/    per-step frames for the "See what the robot sees" viewer
assets/img/            setup close-ups, real setup photo, randomized wrist views, og.jpg (link-preview image, a frame of hero.mp4)
assets/stl/            printable rack, dish and camera mount
assets/data/           clips.json (per-frame phase/poured/spilled), results.json (chart data)
```

## Updating

GitHub Pages lets browsers cache files for 10 minutes. After changing `css/` or `js/`, bump the `?v=` tag on their links in
`index.html` so visitors get the new files as soon as the page itself refreshes.

## Preview locally

The page fetches JSON, so open it through a server rather than as a file:

```bash
python3 -m http.server 8765 --directory website
```

then visit http://localhost:8765.

## Regenerate the media and data

Run from the main project repository (`intro2robo_final`), which has the simulator, checkpoints and logs:

```bash
conda activate mujoco
MUJOCO_GL=egl python scripts/site/render_site_media.py   # videos, viewer frames, stills (~1 min on GPU)
python scripts/site/export_site_data.py                  # chart data, STLs
python scripts/site/process_real_media.py                # real-robot clips and photo from sim2real/ (cut, 4×, metadata stripped)
```

Every clip is a held-out episode from `scripts/paper_figs/paper_evals.py` (same seeds), so its outcome matches the
report.

## Deploy on GitHub Pages

Push this folder as the root of its own repository, then in the repository's *Settings → Pages* choose
*Deploy from a branch*, branch `main`, folder `/ (root)`. The `.nojekyll` file tells Pages to serve the files as they are.
