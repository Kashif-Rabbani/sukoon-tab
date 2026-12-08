<p align="center"><img src="assets/logo.png" width="112" height="112" alt="Sukoon Tab logo"></p>

<h1 align="center">Sukoon Tab</h1>

<p align="center"><b>A calm new tab for people with too many tabs.</b><br>Your tab groups at a glance, idle tabs put to rest, and a clock behind the mountains.</p>

<p align="center">
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/data-stays%20local-555" alt="Data stays local">
</p>

*Sukoon* (سکون) means calm, peace of mind.

<p align="center"><img src="assets/screenshot.jpg" alt="Sukoon Tab: a clock over an evening sky, a memory widget, and tab groups as cards showing which tabs are resting"></p>

## Features

**Sukoon rests idle tabs.** A tab you haven't looked at for 5 minutes is discarded by Chrome to free its memory. It keeps its place and title, and reloads when you click it. The tab you're on, pinned tabs, tabs playing sound and sites you protect are never touched.

**Your tabs, under the clock.**
- Every tab group as a card, with each tab's status: open, resting, playing, pinned, or minutes until it rests
- **Smart view** sorts tabs by kind (mail, docs, code, AI, work…), then by app (Google Docs, GitHub, Claude…)
- Duplicate tabs flagged, with one button to close the extra copies
- Gmail accounts with unread counts, read from tab titles (no Gmail access)

<p align="center"><img src="assets/screenshot-smart.jpg" width="720" alt="Smart view: tabs sorted into Mail, Calendar, Code, AI, Docs and more, with GitHub tabs grouped together"></p>

**A quiet home screen.**
- Glass clock tucked behind the landscape; four built-in wallpapers or your own photos
- 3D Wallpaper Engine: an on-device depth model puts the clock behind your photo's subject
- Widgets: This computer (memory), To-do, Notes, Sticky note, Pomodoro, World clock, Calendar, App folder

## Install

1. Clone or download this repo and keep the folder.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the folder with `manifest.json`.
4. Open a new tab. If Chrome asks, choose **Keep it**.

Works the same in Edge, Brave, Arc, Opera and Vivaldi. To update: `git pull`, then **↻** on the extension card. It never updates itself.

**Tips:** **+** in the top bar adds a widget. `T` opens all tab groups full screen. The button at the bottom right changes the wallpaper.

## Privacy

Local only: no server, no account, no analytics. Settings, notes, wallpapers and tab data stay in your browser. Nothing goes over the network unless you start it: opening a link, pasting an image link for an icon, or downloading the optional depth model (~27 MB, Hugging Face).

| Permission | Why |
| --- | --- |
| `tabs`, `tabGroups` | Show and group your tabs, rest idle ones |
| `alarms` | Check for idle tabs once a minute |
| `system.memory` | Memory in use (totals only) |
| `storage`, `unlimitedStorage` | Settings, notes and wallpapers |
| `favicon` | Site icons from Chrome's own cache |

## Development

Plain HTML, CSS and JavaScript, no build step. Edit, press **↻** on the extension card, open a new tab. Tests: `for t in tests/*.mjs; do node $t; done`.

- `background.js`, `js/sukoon.js`: idle-tab resting
- `js/tabgroups.js`, `js/smart.js`: the tab board and Smart view
- `js/app.js`: boot, settings, wallpapers, clock
- `js/widgets*.js`: widgets

## Credits

Screenshots use made-up tabs and accounts. Forked from [BetterTab](https://github.com/rahul-codes-insta/better-tab) by Rahul (MIT). Uses [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT), [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) (Apache-2.0), and the [Oswald](https://fonts.google.com/specimen/Oswald) and [Inter](https://rsms.me/inter/) fonts (OFL).

[MIT License](LICENSE)
