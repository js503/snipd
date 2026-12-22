<p align="center">
  <img src="snipd-app-icon.png" width="92" height="92" alt="">
</p>
<h1 align="center">snipd</h1>
<p align="center">
  <strong>Drag to capture. Paste anywhere.</strong><br>
  Free screenshots and screen recordings for Windows and macOS.<br>
  No account. No subscription.
</p>
<p align="center">
  <a href="https://github.com/js503/snipd/releases/latest"><strong>Download snipd</strong></a>
  &nbsp; · &nbsp; <a href="#quick-start">Quick start</a>
  &nbsp; · &nbsp; <a href="#shortcuts">Shortcuts</a>
</p>

<p align="center">
  <img src="docs/snipd-capture.gif" width="880" alt="A user selects a traffic chart, applies a saved purple border in snipd, and pastes it into a team update.">
</p>
<p align="center">
  <em>Capture a chart, apply a saved border, and paste it into a team update.</em>
</p>

## Quick start

1. [Download the installer](https://github.com/js503/snipd/releases/latest) for your computer. On Windows, run the x64 setup file. On Mac, open the Apple silicon (`arm64`) or Intel (`x64`) DMG and drag snipd to Applications.
2. Open snipd and choose **Region**. On Mac, allow snipd in **System Settings → Privacy & Security → Screen & System Audio Recording**, then quit and reopen it.
3. Drag around what you want to share. Release to copy it, then paste into a chat, document, or issue.

**Want to stay in the app you're using?** In **Settings → Capture**, enable **Copy and notify without reopening snipd**. Use a shortcut and watch for the clipboard confirmation.

The public Mac installers use ad hoc signing and are not notarized. macOS may block launch or request Screen Recording access again after an update.

## Shortcuts

| Capture | Windows | macOS |
| --- | --- | --- |
| Region | Ctrl + Shift + F8 | ⌘ + Shift + F8 |
| Window | Ctrl + Shift + F9 | ⌘ + Shift + F9 |
| Display | Ctrl + Shift + F10 | ⌘ + Shift + F10 |

Change these in **Settings → Shortcuts**. Press **Esc** to cancel a selection.

## Get more from a capture

- **Catch a menu before it disappears.** Set a delay of 1, 2, 3, 4, 5, or 10 seconds, then open the menu.
- **Show exactly where to look.** Use **Markup** to draw, highlight, add shapes, crop, or cover sensitive details. Select **Apply** to copy the edited image.
- **Copy words from an image.** **Text** recognizes English offline. Use **Quick redact** to cover detected email addresses and phone numbers, then review the result before sharing.
- **Save a copy automatically.** Choose a folder and export format in **Settings → Export**. PNG keeps transparent freeform edges. JPEG fills them with white.
- **Record a walkthrough.** Choose **Record** and drag over a region. Videos are saved as WebM at up to 1080p and 30 fps. Microphone audio is optional. System audio is available on Windows.

### Use a border preset

Open **Customize** beside **Border**. Pick a screen color with the eyedropper or enter a hex value, adjust **Width** and **Radius**, then name the style and choose **Save preset**.

Choose **Copy image** to put the framed version of an existing capture on the clipboard. While **Border** is on, new captures include the frame automatically. Toggle it off to return to the original. Your presets are saved between sessions. Borders are off by default when you launch snipd.

## Build from source

Use Node.js 22.12 or later. Run these commands from the repository root.

```sh
npm ci
npm run check
npm start
```

`npm run check` checks JavaScript syntax. Run `npm run dist` to build a Windows NSIS installer or a macOS DMG. Local Mac builds require an Apple Development signing identity. See [Mac signing and upgrade checks](docs/mac-builds.md) to keep Screen Recording access across local builds.
