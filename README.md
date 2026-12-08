<p align="center"><img src="assets/logo.png" width="112" height="112" alt="Sukoon Tab logo"></p>

<h1 align="center">Sukoon Tab</h1>

<p align="center"><b>A calm new tab: the clock behind the scene, your tab groups at a glance, and idle tabs resting.</b></p>

<p align="center">
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome Manifest V3">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
</p>

<p align="center"><sub>Set up: <a href="#install-in-chrome">Install in Chrome</a></sub></p>

---

## Why Sukoon Tab

You open a new tab dozens of times a day. Most of the time it's for a split second, on the way to somewhere else. But that split second sets the mood. A wall of tiles, news headlines and notification counts makes you feel busy before you've even started. A blank white page feels like nothing at all.

Sukoon Tab tries to make that moment feel calm. It's built like the home screen of a good TV: a beautiful picture, a big clock tucked *behind* the landscape so it feels part of the scene, and only the few things you actually reach for, waiting quietly at the bottom. Nothing blinks, nothing asks for your attention, nothing tries to sell you anything.

A few ideas guide every decision:

- **Calm first.** The page should feel like looking out of a window, not at a dashboard. Everything that isn't the picture and the time stays small, soft and out of the way until you need it.
- **Yours, not ours.** Your apps, your wallpapers, your layout. Chill and Work modes let the same browser feel different at 11 pm on a Sunday and 10 am on a Monday.
- **Private by default.** There's no account, no server and no tracking. Your settings, notes and watch history live in your browser and never leave it. Even the 3D wallpaper engine runs entirely on your own computer.
- **Fast and light.** It's plain HTML, CSS and JavaScript with no framework and no build step, so a new tab opens instantly.

## Features

**The home screen**
- A large clock that sits behind hills, trees and mountains, with a date above it
- Four built-in wallpapers (Dusk, Glen, Mist and Mountains), each with its own clock position and fade
- Clock colours picked from your wallpaper, plus Default, Dark and a colour picker of your own
- Clock size, weight, fade and position, wallpaper blur, small clock in the top bar, 12/24-hour time
- Text turns dark automatically on light wallpapers so it stays readable
- Night mode that dims everything for late evenings

**3D Wallpaper Engine**
- Turn any photo into a wallpaper with the clock behind the subject
- Uses an on-device depth model (an optional ~27 MB download); your photo never leaves your computer
- Fine-tune the depth, edge softness and clock height, or paint the cut-out by hand

**Apps and search**
- A dock of your own apps: paste a link; the icon comes from Chrome's own favicon cache, or upload your own
- Bar or Drawer style, drag to reorder, keyboard navigation
- One search box for your apps and the web, with Google, Claude, ChatGPT, Perplexity and more
- Start typing anywhere on the page to search

**Modes**
- Chill and Work (and more), each with its own apps, wallpaper and clock
- Optional fully separate setups per mode

**Widgets**
- To-do, Notes, Sticky note, Pomodoro, World clock, Calendar, App folder
- App folders that grow with your apps, or stay a compact square with the rest one click away
- Snap to a grid or move freely; several sizes; each has its own small settings menu

**Notes**
- A built-in notes app that opens over the page, with starred notes pinned to the top

## Install in Chrome

Sukoon Tab isn't on the Chrome Web Store, so you load it from this folder.

1. **Keep this folder** somewhere it can stay. Chrome loads the extension from it, so don't delete or move it afterwards.
2. **Open the extensions page.** Type `chrome://extensions` in the address bar and press Enter.
3. **Turn on Developer mode** with the switch in the top-right corner.
4. **Click "Load unpacked"** (top left) and choose this folder: the one that contains `manifest.json`.
5. **Open a new tab.** If Chrome asks whether to keep the changed new tab page, choose **Keep it**.

If you used the standalone Sukoon extension before, remove it: Sukoon Tab already rests idle tabs.

> **Works in other Chromium browsers too.** Edge (`edge://extensions`), Brave (`brave://extensions`), Arc, Opera and Vivaldi all support "Load unpacked" in the same way.

### Updating

Sukoon Tab never updates itself and never checks for new versions. To update, `git pull` (or replace the folder), review the change, then press **↻ reload** on Sukoon Tab's card in `chrome://extensions`. Your settings, notes and wallpapers live in the browser, not the folder, so they stay.

### Uninstalling

Click **Remove** on Sukoon Tab's card in `chrome://extensions`. This also deletes everything Sukoon Tab saved in your browser. If you want to keep your apps, modes and settings, use **Settings → Backup → Export** first (wallpapers you made aren't included in the backup).

## Getting started

- **Add an app:** press **+** in the dock and paste a link. The name and icon fill in by themselves.
- **Edit an app:** right-click it to rename, change its icon, move it to another mode or remove it. Drag to reorder.
- **Switch modes:** use the Chill / Work pills in the top-left corner.
- **Add a widget:** press **+**, open the Widgets tab and pick one. Right-click a widget, or use its gear, for its settings.
- **Change the wallpaper:** open **Settings → Wallpaper**.
- **Change the clock:** open **Settings → Clock** for its position, size and 12/24-hour time. Turn on **Advanced settings** for colour, fade, weight and more.
- **Make your own 3D wallpaper:** **Settings → Wallpaper → 3D Wallpaper Engine → Download**, then **Open**.

### Keyboard shortcuts

| Key | What it does |
| --- | --- |
| `/` or just start typing | Search |
| `Enter` | Open the top match |
| `Shift` + `Enter` | Search the web |
| `←` `→` | Move between apps in the dock |
| `↑` | Open the app drawer (Drawer style) |
| `Esc` | Close the drawer, a menu or Notes |
| `⌘/Ctrl` + `N` | New note (in Notes) |
| `⌘/Ctrl` + `D` | Star the note (in Notes) |

## Privacy

Sukoon Tab is local only. It has no backend, no analytics, no cookies, no sign-ins and no access to the sites you visit.

- **Settings, apps, notes, widgets and wallpapers** are stored in your browser (`chrome.storage` and IndexedDB).
- **App icons** come from Chrome's own favicon cache, or from an image you choose.
- **The only network requests** are ones you start yourself: opening an app or a search, pasting an image link for an icon, and downloading the optional depth model for the 3D Wallpaper Engine from Hugging Face.

### Permissions

| Permission | Why |
| --- | --- |
| `storage`, `unlimitedStorage` | Save your settings, notes and wallpapers locally |
| `favicon` | Show site icons for your apps from Chrome's cache |
| `tabs`, `tabGroups` | Show your tab groups on the new tab (read locally, never sent anywhere) |
| `alarms` | Sukoon checks for idle tabs once a minute |
| `system.memory` | Show how much of your computer's memory is in use, above your tab groups (totals only) |

## Project structure

```
sukoon-tab/
├── manifest.json        Chrome extension manifest (MV3)
├── newtab.html          The new tab page
├── styles.css           All styles for the new tab
├── engine.html/.css     The 3D Wallpaper Engine page
├── js/
│   ├── app.js           Boot, settings, dock, wallpapers, clock, modes
│   ├── widgets*.js      The widget layer and every widget type
│   ├── notes.js         The Notes app
│   ├── search.js        Search bar and engines
│   ├── engine.js        3D Wallpaper Engine (depth model + cut-out)
│   ├── palette.js       Clock colours picked from a picture
│   └── ...              Storage, motion, dialogs and helpers
├── assets/              Icons, fonts and built-in wallpapers
└── vendor/ort/          ONNX Runtime Web (runs the depth model)
```

There's no build step. Edit a file, press **↻ reload** on the extension card, and open a new tab.

## Acknowledgements

- Based on [BetterTab](https://github.com/rahul-codes-insta/better-tab) by Rahul (MIT)

- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT) runs the depth model in the browser
- [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) (Apache-2.0) powers the 3D Wallpaper Engine
- [Oswald](https://fonts.google.com/specimen/Oswald) and [Inter](https://rsms.me/inter/) fonts (SIL Open Font License)

## License

Sukoon Tab is released under the [MIT License](LICENSE), like the BetterTab code it started from.
