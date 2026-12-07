# snipd

A desktop screenshot and region-recording app for Windows and macOS. The shared Pixel Office interface uses opaque surfaces, a bundled font, and a one-row toolbar.

![snipd dashboard on Windows](docs/snipd-windows.png)

## Run locally

Install Node.js 22.12 or later, then run:

```sh
npm ci
npm start
```

On macOS, allow **Screen Recording** for snipd in **System Settings → Privacy & Security**. An unpackaged development run may ask for access on behalf of Electron or your terminal. Quit and reopen the app after granting access.

## Capture and edit

- **Region** and **Freeform** let you draw directly over the live desktop, then capture when you release the mouse. Freeform saves the area outside your outline as transparent. **Window** lists open windows by title and captures only the one you choose. **Display** captures the display under the pointer. Press **Esc** to dismiss the picker.
- **Delay** lets you arrange the screen before capture. **Record** saves a region recording as WebM at up to 1080p and 30 fps. The recording preview opens in your default player. Microphone audio is opt-in on both platforms, and system audio is optional on Windows.
- **Markup** adds pen, highlight, rectangle, emoji, crop, and manual redaction. Undo and redo apply until you commit the edits.
- **Text** uses offline English OCR, with selected-text copy and quick redaction of detected phone numbers and emails. Review redactions before sharing.
- **Settings** configures the three global shortcuts, screenshot save folder, auto-save, and background mode. With background mode on, closing the dashboard frees its renderer and keeps the tray and global shortcuts active. Enable **Copy and notify without reopening snipd** to keep the dashboard hidden after a screenshot and get a brief clipboard confirmation above the taskbar. Choose **Quit snipd** in the tray to exit.

![snipd shortcut and save-folder settings](docs/snipd-settings.png)

| Mode | Windows default | macOS default |
| --- | --- | --- |
| Region | Ctrl + Shift + F8 | Cmd + Shift + F8 |
| Window | Ctrl + Shift + F9 | Cmd + Shift + F9 |
| Display | Ctrl + Shift + F10 | Cmd + Shift + F10 |

## Image export

In **Settings → Export**, choose lossless PNG or compressed JPEG as the default for Save As and auto-save. JPEG offers Light (95), Balanced (80), and Strong (60) compression. Save As can override the format for one file. JPEG fills transparent areas with white.

## Build

Run `npm run check` for JavaScript syntax validation. Run `npm run dist` on Windows for NSIS or on macOS for DMG. Distribution signing and notarization require credentials.

Recording streams chunks to disk, and OCR runs in a worker that exits after each job. snipd currently uses Electron, and macOS capture, appearance, and memory use still need validation on a Mac. Remaining parity work includes macOS system audio, captions and editing handoff, GIF export, and native sharing. The Windows development build measured 185 MiB of private memory with the dashboard open and 160 MiB with just the tray running. Treat those as a one-machine baseline.

[Explore the ten logo sketches and download their SVG icons](docs/logos.html).
