const { app, BrowserWindow, clipboard, ClipboardItem, desktopCapturer, dialog, globalShortcut,
  ipcMain, Menu, nativeImage, screen, shell, systemPreferences, Tray } = require('electron');
const { open, rename, unlink, writeFile } = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { modes, preferences } = require('./preferences');

const prefs = preferences(app, globalShortcut, capture);
let dashboard;
let overlay;
let tray;
let selection;
let latest;
let capturing = false;
let quitting = false;
let recorder;
let recording;
let readingText = false;

function createWindow(options) {
  return new BrowserWindow({
    ...options, autoHideMenuBar: true, backgroundColor: '#d5d2cb',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true }
  });
}

function showDashboard() {
  if (!dashboard) {
    dashboard = createWindow({ width: 940, height: 620, minWidth: 550, minHeight: 360, title: 'snipd' });
    dashboard.on('closed', () => {
      dashboard = undefined;
      latest = undefined;
    });
    dashboard.loadFile('index.html');
  }
  dashboard.show();
  dashboard.focus();
}

function updateTray() {
  if (!prefs.value.background) {
    tray?.destroy();
    tray = undefined;
    return;
  }
  if (tray) return;
  const icon = nativeImage.createFromPath(path.join(__dirname, 'snipd-icon.png')).resize({ width: 18, height: 18 });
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

function snapshot() {
  return { preview: latest?.toDataURL(), size: latest?.getSize() };
}

function report(error) {
  if (dashboard) dashboard.webContents.send('capture:error', error.message);
  else dialog.showErrorBox('snipd', error.message);
}

function copyImage(image) {
  return clipboard.write([new ClipboardItem({ 'image/png': new Blob([image.toPNG()], { type: 'image/png' }) })]);
}

function defaultFile() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return path.join(prefs.value.folder || app.getPath('pictures'), `snipd-${stamp}-${randomUUID().slice(0, 6)}.png`);
}

async function publish(image) {
  if (image.isEmpty()) throw new Error('The selected capture was empty.');
  if (dashboard) {
    latest = image;
    dashboard.webContents.send('capture:updated', snapshot());
  }
  await copyImage(image);
  if (prefs.value.autoSave) await writeFile(defaultFile(), image.toPNG(), { flag: 'wx' });
  dashboard?.webContents.send('capture:status', prefs.value.autoSave ? 'Copied and saved' : 'Copied to clipboard');
}

function closeOverlay() {
  overlay?.destroy();
}

async function capture(mode, delay = 0) {
  if ((!modes.includes(mode) && mode !== 'record') || capturing || overlay || recorder) return;
  capturing = true;
  const previous = dashboard;
  const restore = previous?.isVisible() && !previous.isMinimized();
  try {
    if (restore) previous.hide();
    if (restore || delay) await new Promise(resolve => setTimeout(resolve, delay * 1000 || 180));
    if (quitting) return;
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const displays = screen.getAllDisplays();
    const sources = await desktopCapturer.getSources({
      types: [mode === 'window' ? 'window' : 'screen'],
      thumbnailSize: {
        width: Math.max(...displays.map(d => Math.ceil(d.bounds.width * d.scaleFactor))),
        height: Math.max(...displays.map(d => Math.ceil(d.bounds.height * d.scaleFactor)))
      }
    });
    if (process.platform === 'darwin' && systemPreferences.getMediaAccessStatus('screen') !== 'granted') {
      throw new Error('Allow Screen Recording for snipd in System Settings → Privacy & Security, then reopen snipd.');
    }
    if (mode === 'window') {
      const windows = sources.filter(source => !source.thumbnail.isEmpty() && source.name !== 'snipd');
      if (!windows.length) throw new Error('No capturable windows were found.');
      selection = { mode, windows };
      overlay = createWindow({ width: 640, height: 490, show: false, title: 'Select a window', skipTaskbar: true });
    } else {
      const source = sources.find(item => item.display_id === String(display.id))
        ?? (displays.length === 1 ? sources[0] : undefined);
      if (!source || source.thumbnail.isEmpty()) throw new Error('Could not capture this display.');
      const image = nativeImage.createFromBuffer(source.thumbnail.toPNG());
      if (mode === 'screen') return await publish(image);
      selection = { mode, image, source };
      overlay = createWindow({
        ...display.bounds, show: false, frame: false, resizable: false, movable: false,
        skipTaskbar: true, fullscreenable: false, enableLargerThanScreen: true
      });
      overlay.setAlwaysOnTop(true, 'screen-saver');
    }
    overlay.on('closed', () => {
      overlay = undefined;
      selection = undefined;
      if (restore && !previous.isDestroyed()) previous.show();
      if (!dashboard && !recorder && !prefs.value.background) app.quit();
    });
    overlay.webContents.once('render-process-gone', closeOverlay);
    await overlay.loadFile(mode === 'window' ? 'windows.html' : 'selection.html');
  } catch (error) {
    closeOverlay();
    report(error);
  } finally {
    capturing = false;
    if (!overlay && restore && !previous.isDestroyed()) previous.show();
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
ui('dashboard:capture', (mode, delay) => capture(mode, [0, 1, 2, 3, 4, 5, 10].includes(delay) ? delay : 0));
ui('dashboard:settings', () => ({ ...prefs.value, registered: prefs.status(), systemAudioSupported: process.platform === 'win32' }));
ui('dashboard:settings-save', async input => {
  await prefs.save(input);
  updateTray();
  return { ...prefs.value, registered: prefs.status(), systemAudioSupported: process.platform === 'win32' };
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
ui('dashboard:copy', () => latest && copyImage(latest));
ui('dashboard:edit', async data => {
  if (!latest || typeof data !== 'string' || !data.startsWith('data:image/png;base64,') || data.length > 130_000_000) return;
  await publish(nativeImage.createFromDataURL(data));
});
ui('dashboard:save', async () => {
  if (!latest) return false;
  const image = latest;
  const { canceled, filePath } = await dialog.showSaveDialog(dashboard, {
    defaultPath: defaultFile(), filters: [{ name: 'PNG image', extensions: ['png'] }]
  });
  if (canceled) return false;
  await writeFile(filePath, image.toPNG());
  return true;
});
picker('selection:frame', () => selection?.image && { mode: selection.mode, image: selection.image.toDataURL() });
picker('selection:windows', () => selection?.windows?.map(({ name, thumbnail }, index) => ({
  name, index, image: thumbnail.resize({ width: 200 }).toDataURL()
})));
picker('selection:ready', () => overlay.show());
picker('selection:cancel', closeOverlay);
picker('selection:window', async index => {
  const item = selection?.windows?.[index];
  if (!item) return;
  selection = undefined;
  try { await publish(nativeImage.createFromBuffer(item.thumbnail.toPNG())); }
  catch (error) { report(error); }
  finally { closeOverlay(); }
});
picker('selection:commit', async rect => {
  if (!selection?.image || !rect) return;
  const { left, top, right, bottom, mask } = rect;
  if (![left, top, right, bottom].every(n => Number.isFinite(n) && n >= 0 && n <= 1)
      || right <= left || bottom <= top) return;
  const { image, mode, source } = selection;
  selection = undefined;
  const { width, height } = image.getSize();
  const x = Math.floor(left * width);
  const y = Math.floor(top * height);
  try {
    if (mode === 'record') {
      closeOverlay();
      await startRecording(source, { left, top, right, bottom });
      return;
    }
    const result = mode === 'freeform' && typeof mask === 'string' && mask.startsWith('data:image/png;base64,') && mask.length < 130_000_000
      ? nativeImage.createFromDataURL(mask)
      : image.crop({ x, y, width: Math.ceil(right * width) - x, height: Math.ceil(bottom * height) - y });
    await publish(result);
  } catch (error) { report(error); }
  finally { closeOverlay(); }
});

async function startRecording(source, region) {
  const parent = dashboard;
  if (parent && !parent.isVisible()) parent.show();
  const options = {
    defaultPath: defaultFile().replace(/\.png$/, '.webm'),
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
    Menu.setApplicationMenu(null);
    await prefs.load();
    updateTray();
    showDashboard();
    app.on('activate', () => { if (!capturing && !overlay) showDashboard(); });
  }).catch(report);
  app.on('window-all-closed', () => { if (quitting || !prefs.value.background) app.quit(); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
}
