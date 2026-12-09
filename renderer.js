const get = id => document.getElementById(id);
const api = window.snipd;
const status = message => { get('status').textContent = message; };
let delay = 0;
let folder = '';

function show(shot) {
  const hasCapture = Boolean(shot.preview);
  get('empty').hidden = hasCapture;
  get('image').hidden = !hasCapture;
  for (const id of ['copy', 'save', 'markup', 'ocr', 'print']) get(id).disabled = !hasCapture;
  if (hasCapture) {
    get('image').src = shot.preview;
    get('size').textContent = `${shot.size.width} × ${shot.size.height} px`;
  }
}

function action(id, callback) {
  get(id).addEventListener('click', async () => {
    try { await callback(); }
    catch (error) { status(error.message); }
  });
}

api.onCapture(show);
api.onStatus(status);
api.onError(status);
api.state().then(show).catch(error => status(error.message));
for (const mode of ['region', 'freeform', 'screen', 'record']) action(mode, () => api.capture(mode, delay));
action('copy', async () => { await api.copy(); status('Copied to clipboard'); });
action('save', async () => {
  const format = await api.save();
  if (format) status(format === 'jpg' ? 'JPEG saved' : 'PNG saved');
});

const windowPicker = get('dashboard-window-picker');
const windowList = get('dashboard-window-list');
let windowRequest = 0;
let selectedWindow = false;
action('window', async () => {
  const request = ++windowRequest;
  selectedWindow = false;
  windowList.replaceChildren();
  const message = get('dashboard-window-status');
  message.textContent = 'Finding windows…';
  windowPicker.showModal();
  try {
    const items = await api.listWindows();
    if (!windowPicker.open || request !== windowRequest) return;
    message.textContent = items.length ? '' : 'No capturable windows found.';
    for (const item of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.name;
      button.title = item.name;
      button.onclick = async () => {
        selectedWindow = true;
        windowPicker.close();
        try { await api.captureWindow(item.index, delay); }
        catch (error) { status(error.message); }
      };
      windowList.append(button);
    }
    windowList.firstElementChild?.focus();
  } catch (error) {
    message.textContent = error.message;
  }
});
action('dismiss-window-picker', () => windowPicker.close());
windowPicker.addEventListener('close', () => {
  if (!selectedWindow) api.clearWindows().catch(error => status(error.message));
});

const delayPanel = get('delay-panel');
action('delay', () => { delayPanel.returnValue = ''; delayPanel.showModal(); });
delayPanel.addEventListener('close', () => {
  if (!delayPanel.returnValue) return;
  delay = Number(delayPanel.returnValue);
  get('delay').textContent = `Delay · ${delay ? delay + 's' : 'Off'}`;
});

const form = get('preferences');
const settings = get('settings-panel');
const tabs = Array.from(form.querySelectorAll('[role=tab]'));
function activateSettingsTab(selected, focus = false) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', active);
    tab.tabIndex = active ? 0 : -1;
    get(tab.getAttribute('aria-controls')).hidden = !active;
  }
  if (focus) selected.focus();
}
for (const [index, tab] of tabs.entries()) {
  tab.addEventListener('click', () => activateSettingsTab(tab));
  tab.addEventListener('keydown', event => {
    const target = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    activateSettingsTab(tabs[target], true);
  });
}

api.version().then(version => { get('update-version').textContent = `Installed version: ${version}`; });
action('check-update', async () => {
  const check = get('check-update');
  const download = get('download-update');
  const message = get('update-status');
  check.disabled = true;
  download.hidden = true;
  message.textContent = 'Checking GitHub…';
  try {
    const update = await api.checkUpdate();
    message.textContent = update.update ? `snipd ${update.version} is available.` : 'You’re up to date.';
    if (update.update) {
      download.textContent = update.hasInstaller ? 'Download update' : 'View release';
      download.hidden = false;
    }
  } catch (error) {
    message.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
  } finally { check.disabled = false; }
});
action('download-update', api.downloadUpdate);

const shortcutNames = {
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ' ': 'Space'
};
const shortcutFields = form.querySelectorAll('.shortcut-field');
const settingsMessage = get('settings-message');

function captureShortcut(event) {
  if (event.key === 'Tab' || event.key === 'Escape' || event.isComposing) return;
  event.preventDefault();
  if (event.repeat) return;

  const held = [
    event.ctrlKey && 'Control', event.altKey && 'Alt',
    event.shiftKey && 'Shift', event.metaKey && 'Super'
  ].filter(Boolean);
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(event.key)) {
    settingsMessage.textContent = `${held.join(' + ')} · press another key`;
    return;
  }
  let key = shortcutNames[event.key] ?? event.key;
  if (event.shiftKey && /^Digit\d$/.test(event.code)) key = event.code.at(-1);
  if (/^[a-z0-9]$/i.test(key) && held.length) {
    key = key.toUpperCase();
  } else if (!/^(F[1-9]|F1[0-9]|F2[0-4]|PrintScreen|Up|Down|Left|Right|Home|End|PageUp|PageDown|Insert|Delete|Space)$/.test(key)) {
    settingsMessage.textContent = 'Use a function key or combine a letter or number with a modifier.';
    return;
  }
  event.currentTarget.value = [...held, key].join('+');
  settingsMessage.textContent = '';
}

for (const field of shortcutFields) {
  field.addEventListener('keydown', captureShortcut);
  field.addEventListener('keyup', event => {
    if (event.key === 'PrintScreen') captureShortcut(event);
  });
}
settings.addEventListener('close', () => api.closeSettings().catch(error => status(error.message)));

function showFolder(value) {
  folder = value;
  get('folder-label').textContent = value || 'Pictures folder';
}
function updateStartupMode() {
  const { startAtLogin, startupMode, background } = form.elements;
  startupMode.disabled = startAtLogin.disabled || !startAtLogin.checked;
  if (startAtLogin.checked && startupMode.value === 'background') background.checked = true;
}
form.elements.startAtLogin.addEventListener('change', updateStartupMode);
form.elements.startupMode.addEventListener('change', updateStartupMode);

action('settings', async () => {
  if (settings.open) return;
  const prefs = await api.settings();
  for (const [mode, key] of Object.entries(prefs.keys)) form.elements[mode].value = key;
  form.elements.autoSave.checked = prefs.autoSave;
  form.elements.format.value = prefs.format;
  form.elements.jpegQuality.value = prefs.jpegQuality;
  form.elements.background.checked = prefs.background;
  form.elements.startAtLogin.checked = prefs.startAtLogin || prefs.loginStatus === 'requires-approval';
  form.elements.startAtLogin.disabled = !prefs.loginSupported;
  const startupHelp = get('startup-help');
  startupHelp.hidden = prefs.loginSupported && prefs.loginStatus !== 'requires-approval';
  startupHelp.textContent = prefs.loginSupported
    ? 'Approve snipd in macOS Login Items to finish setup.'
    : 'Install snipd to enable startup at sign-in.';
  form.elements.startupMode.value = prefs.startupMode;
  updateStartupMode();
  form.elements.quietCapture.checked = prefs.quietCapture;
  form.elements.microphone.checked = prefs.microphone;
  form.elements.systemAudio.checked = prefs.systemAudio;
  form.elements.systemAudio.disabled = !prefs.systemAudioSupported;
  get('system-audio').title = prefs.systemAudioSupported ? '' : 'System audio capture is available on Windows';
  get('settings-message').textContent = Object.keys(prefs.keys).every(mode => prefs.registered.includes(mode))
    ? '' : 'One or more shortcuts are unavailable.';
  showFolder(prefs.folder);
  settings.showModal();
});
action('cancel-settings', () => settings.close());
action('folder', async () => { const selected = await api.folder(); if (selected) showFolder(selected); });
action('reset-folder', () => showFolder(''));
form.addEventListener('submit', async event => {
  event.preventDefault();
  const apply = form.querySelector('footer .primary');
  apply.disabled = true;
  try {
    const keys = Object.fromEntries(['region', 'window', 'screen'].map(mode => [mode, form.elements[mode].value]));
    await api.saveSettings({ keys, folder, autoSave: form.elements.autoSave.checked, background: form.elements.background.checked,
      startAtLogin: form.elements.startAtLogin.checked, startupMode: form.elements.startupMode.value,
      format: form.elements.format.value, jpegQuality: Number(form.elements.jpegQuality.value),
      quietCapture: form.elements.quietCapture.checked, microphone: form.elements.microphone.checked, systemAudio: form.elements.systemAudio.checked });
    settings.close();
    status('Settings saved');
  } catch (error) {
    get('settings-message').textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
  } finally { apply.disabled = false; }
});



let recognized;
action('ocr', async () => {
  const image = get('image');
  const src = image.src;
  get('ocr').disabled = true;
  status('Reading text…');
  try {
    recognized = await api.ocr();
    if (image.src !== src) { status('Capture changed. Run text extraction again.'); return; }
    get('ocr-text').value = recognized.text;
    get('quick-redact').disabled = !recognized.redact.length;
    get('text-panel').showModal();
    status('Text extraction complete');
  } finally { get('ocr').disabled = false; }
});
action('close-text', () => get('text-panel').close());
action('copy-text', async () => {
  const text = get('ocr-text');
  await api.copyText(text.value.slice(text.selectionStart, text.selectionEnd) || text.value);
  status('Text copied');
});
action('quick-redact', async () => {
  const image = get('image');
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  ctx.fillStyle = '#000';
  for (const { x0, y0, x1, y1 } of recognized.redact) ctx.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
  get('text-panel').close();
  await api.edit(canvas.toDataURL());
  status('Email and phone matches redacted. Review the result before sharing.');
});
action('print', api.print);
