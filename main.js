const { app, BrowserWindow, clipboard, ClipboardItem, desktopCapturer, dialog, globalShortcut,
  ipcMain, Menu, nativeImage, screen, shell, systemPreferences, Tray } = require('electron');
const { open, rename, unlink, writeFile } = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { modes, preferences } = require('./preferences');
const { cropSelection } = require('./capture-image');
const { encode, formats, saveTarget } = require('./image-export');
let windowsCapture;
if (process.platform === 'win32') {
  try { windowsCapture = require('./windows-capture'); }
  catch (error) { console.warn('Native capture unavailable:', error.message); }
}

const prefs = preferences(app, globalShortcut, capture);
let dashboard;
let overlay;
let tray;
let selection;
let dashboardWindows;
let latest;
const { validateBorder, addBorder } = require('./border');
let border = null;
const framed = image => addBorder(image, border, nativeImage);
let capturing = false;
let quitting = false;
let recorder;
let recording;
let readingText = false;
let toast;
let toastTimer;

function createWindow(options) {
  return new BrowserWindow({
    autoHideMenuBar: true, backgroundColor: '#d5d2cb', ...options,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true }
  });
}

function showDashboard(mode = 'window') {
  if (!dashboard) {
    dashboard = createWindow({ show: false, width: 940, height: 620, minWidth: 550, minHeight: 360, title: 'snipd', icon: path.join(__dirname, 'snipd-app-icon.png') });
    dashboard.on('closed', () => {
      prefs.resume();
      dashboard = undefined;
      dashboardWindows = undefined;
      latest = undefined;
    });
    dashboard.loadFile('index.html');
  }
  if (mode === 'minimized') dashboard.minimize();
  else {
    dashboard.show();
    dashboard.focus();
  }
}

function updateTray() {
  if (!prefs.value.background) {
    tray?.destroy();
    tray = undefined;
    return;
  }
  if (tray) return;
  const icon = nativeImage.createFromPath(path.join(__dirname, 'snipd-icon.png')).resize({ width: 18, height: 18 });
  if (process.platform === 'darwin') icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip('snipd');
  tray.on('click', showDashboard);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open snipd', click: showDashboard },
    ...[['Region', 'region'], ['Freeform', 'freeform'], ['Window', 'window'], ['Full display', 'screen']]
      .map(([label, mode]) => ({ label, click: () => capture(mode) })),
    { type: 'separator' },
    { label: 'Quit snipd', click: () => app.quit() }
  ]));
}

function snapshot(png) {
  return { preview: png ? 'data:image/png;base64,' + png.toString('base64') : latest?.toDataURL(), size: latest?.getSize() };
}

function report(error) {
  if (dashboard) dashboard.webContents.send('capture:error', error.message);
  else dialog.showErrorBox('snipd', error.message);
}

function copyImage(image, png = image.toPNG()) {
  return clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]);
}

function defaultFile(extension) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return path.join(prefs.value.folder || app.getPath('pictures'), `snipd-${stamp}-${randomUUID().slice(0, 6)}.${extension}`);
}

function dismissToast() {
  clearTimeout(toastTimer);
  if (toast && !toast.isDestroyed()) toast.destroy();
  toast = undefined;
}

function showCopyToast(display) {
  dismissToast();
  const width = 254;
  const height = 48;
  const work = display.workArea;
  const window = new BrowserWindow({
    width, height, x: work.x + work.width - width - 14, y: work.y + work.height - height - 14,
    show: false, frame: false, focusable: false, skipTaskbar: true, resizable: false,
    alwaysOnTop: true, backgroundColor: '#d5d2cb', webPreferences: { sandbox: true }
  });
  toast = window;
  window.setIgnoreMouseEvents(true);
  window.loadFile('toast.html').then(() => {
    if (toast !== window || window.isDestroyed()) return;
    window.showInactive();
    toastTimer = setTimeout(dismissToast, 2800);
  }).catch(() => {
    if (toast === window) dismissToast();
  });
}

async function publish(original, options) {
  if (original.isEmpty()) throw new Error('The selected capture was empty.');
  const image = framed(original);
  let png;
  let copied = false;
  if (windowsCapture) {
    try { copied = windowsCapture.copyImage(image); }
    catch (error) { console.warn('Native clipboard fell back:', error.message); }
  }
  if (!copied) {
    png = image.toPNG();
    await copyImage(image, png);
  }
  options?.onCommit();
  if (options?.quiet) showCopyToast(options.display);
  if (dashboard || prefs.value.autoSave) {
    // Let the clipboard and confirmation settle before encoding a full-resolution preview.
    if (copied) await new Promise(resolve => setImmediate(resolve));
    if (dashboard) {
      latest = original;
      dashboard.webContents.send('capture:updated', snapshot(original === image ? png : undefined));
    }
    if (prefs.value.autoSave) {
      const { format, jpegQuality } = prefs.value;
      const data = format === 'png' && png ? png : encode(image, format, jpegQuality);
      await writeFile(defaultFile(format), data, { flag: 'wx' });
    }
  }
  dashboard?.webContents.send('capture:status', prefs.value.autoSave ? 'Copied and saved' : 'Copied to clipboard');
}

function closeOverlay() {
  overlay?.destroy();
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function getSources(type, thumbnails = true) {
  const displays = screen.getAllDisplays();
  const thumbnailSize = thumbnails ? {
    width: Math.max(...displays.map(d => Math.ceil(d.bounds.width * d.scaleFactor))),
    height: Math.max(...displays.map(d => Math.ceil(d.bounds.height * d.scaleFactor)))
  } : { width: 0, height: 0 };
  let sources;
  let captureError;
  try {
    sources = await desktopCapturer.getSources({ types: [type], thumbnailSize });
  } catch (error) {
    // macOS can reject the request before returning any sources.
    captureError = error;
  }
  if (process.platform === 'darwin' && systemPreferences.getMediaAccessStatus('screen') !== 'granted') {
    throw new Error('Allow Screen Recording for snipd in System Settings → Privacy & Security, then reopen snipd.');
  }
  if (captureError) throw captureError;
  return sources;
}

async function displaySource(display, thumbnails = true) {
  const sources = await getSources('screen', thumbnails);
  const source = sources.find(item => item.display_id === String(display.id))
    ?? (screen.getAllDisplays().length === 1 ? sources[0] : undefined);
  if (!source || (thumbnails && source.thumbnail.isEmpty())) throw new Error('Could not capture this display.');
  return source;
}

async function captureDisplay(display, rect, points, sync) {
  if (windowsCapture) {
    try {
      const { x, y, width, height } = screen.dipToScreenRect(null, display.bounds);
      const left = rect ? Math.floor(rect.left * width) : 0;
      const top = rect ? Math.floor(rect.top * height) : 0;
      const right = rect ? Math.ceil(rect.right * width) : width;
      const bottom = rect ? Math.ceil(rect.bottom * height) : height;
      const area = { x: x + left, y: y + top, width: right - left, height: bottom - top };
      const raw = await windowsCapture.desktop(area, sync);
      const image = nativeImage.createFromBitmap(raw.data, raw);
      if (!points) return image;
      const relative = points.map(([u, v]) => [(u * width - left) / area.width, (v * height - top) / area.height]);
      return cropSelection(image, { left: 0, top: 0, right: 1, bottom: 1 }, relative, nativeImage);
    } catch (error) {
      console.warn('Native display capture fell back:', error.message);
    }
  }
  if (sync) await wait(45);
  const { thumbnail } = await displaySource(display);
  return rect ? cropSelection(thumbnail, rect, points, nativeImage) : thumbnail;
}

async function captureWindow(item) {
  if (windowsCapture) {
    try {
      const raw = await windowsCapture.window(item.id);
      return nativeImage.createFromBitmap(raw.data, raw);
    } catch (error) {
      console.warn('Native window capture fell back:', error.message);
    }
  }
  const source = (await getSources('window')).find(window => window.id === item.id);
  if (!source || source.thumbnail.isEmpty()) throw new Error('Could not capture this window.');
  return source.thumbnail;
}

async function capture(mode, delay = 0) {
  if ((!modes.includes(mode) && mode !== 'record') || capturing || overlay || recorder) return;
  capturing = true;
  dismissToast();
  const previous = dashboard;
  const quiet = prefs.value.quietCapture && mode !== 'record';
  let committed = false;
  const restore = previous?.isVisible() && !previous.isMinimized();
  const restoreDashboard = () => {
    if (!restore || previous.isDestroyed()) return;
    if (!quiet) previous.show();
    else if (!committed) previous.showInactive();
  };

  try {
    if (restore) previous.hide();
    if (delay) await wait(delay * 1000);
    if (quitting) return;
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const options = { quiet, display, onCommit: () => { committed = true; } };
    if (mode === 'window') {
      selection = { mode, options, windows: windowsCapture?.windows().filter(source => source.name !== 'snipd') };
      overlay = createWindow({ width: 640, height: 420, show: false, title: 'Select a window', skipTaskbar: true });
    } else if (mode === 'screen') {
      const image = await captureDisplay(display, undefined, undefined, restore && !delay);
      await publish(image, options);
      return;
    } else {
      selection = { mode, options };
      overlay = createWindow({
        ...display.bounds, show: false, frame: false, resizable: false, movable: false,
        skipTaskbar: true, fullscreenable: false, enableLargerThanScreen: true,
        transparent: true, backgroundColor: '#00000000', hasShadow: false
      });
      overlay.setAlwaysOnTop(true, 'screen-saver');
    }
    overlay.on('closed', () => {
      overlay = undefined;
      selection = undefined;
      if (!capturing) restoreDashboard();
      if (!dashboard && !recorder && !prefs.value.background) app.quit();
    });
    overlay.webContents.once('render-process-gone', closeOverlay);
    await overlay.loadFile(mode === 'window' ? 'windows.html' : 'selection.html');
  } catch (error) {
    closeOverlay();
    report(error);
  } finally {
    capturing = false;
    if (!overlay) restoreDashboard();
  }
}

function trusted(channel, owner, handler) {
  ipcMain.handle(channel, (event, ...args) => {
    if (event.sender === owner()?.webContents) return handler(...args);
  });
}

const ui = (channel, handler) => trusted(channel, () => dashboard, handler);
const picker = (channel, handler) => trusted(channel, () => overlay, handler);
ui('dashboard:state', snapshot);
ui('dashboard:window-list', async () => {
  dashboardWindows = (windowsCapture ? windowsCapture.windows() : await getSources('window', false))
    .filter(item => item.name && item.name !== 'snipd' && item.name !== 'Select a window');
  return dashboardWindows.map(({ name }, index) => ({ name, index }));
});
ui('dashboard:window-clear', () => { dashboardWindows = undefined; });
ui('dashboard:window-capture', async (index, delay) => {
  const item = dashboardWindows?.[index];
  if (!item || capturing || overlay || recorder) return;
  dashboardWindows = undefined;
  capturing = true;
  dismissToast();
  const previous = dashboard;
  const quiet = prefs.value.quietCapture;
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  let committed = false;
  try {
    previous.hide();
    if ([1, 2, 3, 4, 5, 10].includes(delay)) await wait(delay * 1000);
    await publish(await captureWindow(item), { quiet, display, onCommit: () => { committed = true; } });
  } finally {
    capturing = false;
    if (!previous.isDestroyed()) {
      if (!quiet) previous.show();
      else if (!committed) previous.showInactive();
    }
  }
});
ui('dashboard:capture', (mode, delay) => capture(mode, [0, 1, 2, 3, 4, 5, 10].includes(delay) ? delay : 0));
const loginSupported = app.isPackaged && ['darwin', 'win32'].includes(process.platform);
const loginOptions = process.platform === 'win32' ? { args: ['--snipd-login'] } : {};
function settingsState() {
  const login = loginSupported ? app.getLoginItemSettings(loginOptions) : {};
  return {
    ...prefs.value, startAtLogin: loginSupported ? login.openAtLogin : prefs.value.startAtLogin,
    loginSupported, loginStatus: login.status, registered: prefs.status(),
    systemAudioSupported: process.platform === 'win32'
  };
}

ui('dashboard:settings', () => {
  const state = settingsState();
  prefs.pause();
  return state;
});
ui('dashboard:settings-close', () => prefs.resume());
ui('dashboard:settings-save', async input => {
  await prefs.save(input);
  updateTray();
  if (loginSupported) {
    const { openAtLogin, status } = app.getLoginItemSettings(loginOptions);
    if (prefs.value.startAtLogin !== openAtLogin && !(status === 'requires-approval' && prefs.value.startAtLogin)) {
      app.setLoginItemSettings({ ...loginOptions, openAtLogin: prefs.value.startAtLogin });
    }
    const login = app.getLoginItemSettings(loginOptions);
    if (prefs.value.startAtLogin !== login.openAtLogin && login.status !== 'requires-approval') {
      throw new Error('Windows or macOS could not update the login item.');
    }
  }
  return settingsState();
});
ui('dashboard:folder', async () => {
  const result = await dialog.showOpenDialog(dashboard, { properties: ['openDirectory', 'createDirectory'] });
  return result.filePaths[0];
});
ui('dashboard:ocr', async () => {
  if (!latest || readingText) throw new Error('Text extraction is unavailable.');
  readingText = true;
  try { return await require('./ocr').readText(latest.toPNG()); }
  finally { readingText = false; }
});
ui('dashboard:copy-text', value => {
  if (typeof value === 'string' && value.length < 1_000_000) return clipboard.writeText(value);
});
ui('dashboard:print', () => {
  if (latest) dashboard.webContents.print({ printBackground: false });
});
ui('dashboard:border', style => {
  if (style !== undefined) border = validateBorder(style);
  return border;
});
ui('dashboard:copy', () => latest && copyImage(framed(latest)));
ui('dashboard:edit', async data => {
  if (!latest || typeof data !== 'string' || !data.startsWith('data:image/png;base64,') || data.length > 130_000_000) return;
  await publish(nativeImage.createFromDataURL(data));
});
ui('dashboard:save', async () => {
  if (!latest) return false;
  const original = latest;
  const style = border;
  const { format, jpegQuality } = prefs.value;
  const other = format === 'jpg' ? 'png' : 'jpg';
  const { canceled, filePath } = await dialog.showSaveDialog(dashboard, {
    defaultPath: defaultFile(format), filters: [formats[format], formats[other]]
  });
  if (canceled || !filePath) return false;
  const output = saveTarget(filePath, format);
  await writeFile(output.filePath, encode(addBorder(original, style, nativeImage), output.format, jpegQuality), output.filePath === filePath ? undefined : { flag: 'wx' });
  return output.format;
});
picker('selection:mode', () => selection?.mode);
picker('selection:windows', async () => {
  const request = selection;
  if (request?.mode !== 'window') return [];
  if (request.windows) return request.windows.map(({ name }, index) => ({ name, index }));
  const sources = await getSources('window', false);
  if (selection !== request) return [];
  request.windows = sources.filter(source => source.name && source.name !== 'snipd' && source.name !== 'Select a window');
  return request.windows.map(({ name }, index) => ({ name, index }));
});
picker('selection:ready', () => overlay.show());
picker('selection:cancel', closeOverlay);
picker('selection:window', async index => {
  const item = selection?.windows?.[index];
  if (!item) return;
  const { options } = selection;
  selection = undefined;
  try {
    overlay.hide();
    await publish(await captureWindow(item), options);
  }
  catch (error) { report(error); }
  finally { closeOverlay(); }
});
picker('selection:commit', async rect => {
  if (!selection || selection.mode === 'window' || !rect) return;
  const { left, top, right, bottom, points } = rect;
  const valid = n => Number.isFinite(n) && n >= 0 && n <= 1;
  if (![left, top, right, bottom].every(valid) || right <= left || bottom <= top) return;
  const { mode, options } = selection;
  if (mode === 'freeform' && (!Array.isArray(points) || points.length < 3 || points.length > 4096 ||
      !points.every(point => Array.isArray(point) && point.length === 2 && point.every(valid)))) return;

  selection = undefined;
  // Hide the picker before asking the compositor for a frame.
  overlay.hide();
  try {
    if (mode === 'record') {
      const source = await displaySource(options.display, false);
      await startRecording({ id: source.id, name: source.name }, { left, top, right, bottom });
      return;
    }
    const image = await captureDisplay(options.display, rect, mode === 'freeform' ? points : undefined, true);
    await publish(image, options);
  } catch (error) { report(error); }
  finally { closeOverlay(); }
});

async function startRecording(source, region) {
  const parent = dashboard;
  if (parent && !parent.isVisible()) parent.show();
  const options = {
    defaultPath: defaultFile('webm'),
    filters: [{ name: 'WebM video', extensions: ['webm'] }]
  };
  const { canceled, filePath } = await (parent ? dialog.showSaveDialog(parent, options) : dialog.showSaveDialog(options));
  if (canceled) return;
  const temp = filePath + '.' + randomUUID() + '.partial';
  const file = await open(temp, 'wx');
  const window = createWindow({ width: 310, height: 118, title: 'snipd · Recording', resizable: false });
  recorder = window;
  const audio = { microphone: prefs.value.microphone, systemAudio: prefs.value.systemAudio && process.platform === 'win32' };
  recording = { temp, file, filePath, region, audio };
  const session = window.webContents.session;
  session.setDisplayMediaRequestHandler((request, callback) => {
    callback(request.frame === window.webContents.mainFrame
      ? { video: source, ...(audio.systemAudio && request.audioRequested && { audio: 'loopback' }) }
      : {});
  });
  window.on('closed', () => {
    session.setDisplayMediaRequestHandler(null);
    const job = recording;
    recording = undefined;
    recorder = undefined;
    if (job && !job.finished && !job.finalizing) job.file.close().then(() => unlink(job.temp)).catch(console.error);
  });
  await window.loadFile('recording.html');
}

const video = (channel, handler) => trusted(channel, () => recorder, handler);
video('record:config', () => ({ ...recording.region, ...recording.audio }));
video('record:chunk', async bytes => {
  const job = recording;
  if (!job || job.finished || job.finalizing || !(bytes instanceof ArrayBuffer) || bytes.byteLength > 16_000_000) {
    throw new Error('Invalid recording chunk.');
  }
  const buffer = Buffer.from(bytes);
  let offset = 0;
  while (offset < buffer.length) {
    const { bytesWritten } = await job.file.write(buffer, offset);
    if (!bytesWritten) throw new Error('Could not write recording.');
    offset += bytesWritten;
  }
});
video('record:done', async success => {
  const job = recording;
  if (!job || job.finished || job.finalizing) return;
  job.finalizing = true;
  try {
    await job.file.close();
    if (success) await rename(job.temp, job.filePath);
    else await unlink(job.temp);
    job.finished = true;
  } catch (error) {
    await unlink(job.temp).catch(() => {});
    throw error;
  } finally { job.finalizing = false; }
});
video('record:open', async () => {
  if (!recording?.finished) return;
  const error = await shell.openPath(recording.filePath);
  if (error) throw new Error(error);
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showDashboard);
  app.on('before-quit', () => { quitting = true; });
  app.whenReady().then(async () => {
    if (process.platform === "darwin") {
      Menu.setApplicationMenu(Menu.buildFromTemplate([
        { role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" }
      ]));
    } else Menu.setApplicationMenu(null);
    await prefs.load();
    updateTray();
    const atLogin = loginSupported && (process.argv.includes('--snipd-login') ||
      (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin));
    const mode = atLogin && prefs.value.startAtLogin ? prefs.value.startupMode : 'window';
    if (mode !== 'background' || !prefs.value.background) showDashboard(mode);
    app.on('activate', () => { if (!capturing && !overlay) showDashboard(); });
  }).catch(report);
  app.on('window-all-closed', () => { if (quitting || !prefs.value.background) app.quit(); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
}
