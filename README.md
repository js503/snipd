# Stop paying for screenshot apps.

**snipd** is a free desktop screenshot and screen-recording app for Windows and macOS. No subscription. No account. Just a one-row toolbar, live selection, and a screenshot on your clipboard.

![Illustrated snipd demo showing a region selection followed by a clipboard confirmation](docs/snipd-capture.gif)

## Capture, copy, move on

| **Capture** | **Edit** | **Export** |
| --- | --- | --- |
| Live region and freeform selection, window or full display, capture delay, and WebM recording. | Pen, highlight, shapes, crop, undo, and offline English text extraction and redaction. | Copy immediately, auto-save to a folder, or choose lossless PNG and compressed JPEG. |

Turn on **Copy and notify without reopening snipd** to capture from a shortcut, see a brief confirmation, and stay in the app you were using.

<p align="center">
  <img src="docs/snipd-windows.png" alt="snipd dashboard on Windows with a synthetic window capture" width="760">
</p>
<p align="center">
  <img src="docs/snipd-settings.png" alt="snipd Export settings with default image format and JPEG compression" width="760">
</p>

## Download snipd

**[Download the latest release](https://github.com/js503/snipd/releases/latest)**

| Platform | Installer |
| --- | --- |
| Windows | Run the Windows x64 setup executable. |
| Mac with Apple silicon | Open the macOS arm64 DMG and drag snipd to Applications. |
| Mac with Intel | Open the macOS x64 DMG and drag snipd to Applications. |

The initial builds are unsigned. On macOS, snipd needs **Screen Recording** access in **System Settings → Privacy & Security**.

## Shortcuts

| Capture | Windows | macOS |
| --- | --- | --- |
| Region | Ctrl + Shift + F8 | Cmd + Shift + F8 |
| Window | Ctrl + Shift + F9 | Cmd + Shift + F9 |
| Display | Ctrl + Shift + F10 | Cmd + Shift + F10 |

Customize shortcuts, launch at sign-in, and export defaults in **Settings**. Choose a dashboard, minimized, or tray-only login launch. For transparent freeform edges, choose PNG. JPEG fills those edges with white.

## Build and verify

For development, install **Node.js 22.12 or later**, then run `npm ci` and `npm start`. Run `npm run check` to validate the JavaScript, or `npm run dist` to build a Windows NSIS installer or macOS DMG. Signing and notarization require platform credentials.

Windows capture and export have been tested. macOS capture and performance still need on-device verification. Recording is limited to 1080p at 30 fps, with optional microphone audio and Windows system audio.

[Explore the Offset logo and the other Pixel Office concepts](docs/logos.html).
