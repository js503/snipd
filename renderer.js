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
for (const mode of ['region', 'freeform', 'window', 'screen', 'record']) action(mode, () => api.capture(mode, delay));
action('copy', async () => { await api.copy(); status('Copied to clipboard'); });
action('save', async () => { if (await api.save()) status('PNG saved'); });

const delayPanel = get('delay-panel');
action('delay', () => { delayPanel.returnValue = ''; delayPanel.showModal(); });
delayPanel.addEventListener('close', () => {
  if (!delayPanel.returnValue) return;
  delay = Number(delayPanel.returnValue);
  get('delay').textContent = `Delay · ${delay ? delay + 's' : 'Off'}`;
});

const form = get('preferences');
const settings = get('settings-panel');
function showFolder(value) {
  folder = value;
  get('folder-label').textContent = value || 'Pictures folder';
}
action('settings', async () => {
  const prefs = await api.settings();
  for (const [mode, key] of Object.entries(prefs.keys)) form.elements[mode].value = key;
  form.elements.autoSave.checked = prefs.autoSave;
  form.elements.background.checked = prefs.background;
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
      microphone: form.elements.microphone.checked, systemAudio: form.elements.systemAudio.checked });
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
