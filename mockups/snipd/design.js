const directions = [
  { key: 'arcade', name: 'Neon Arcade', detail: 'Midnight blue, electric cyan and hot pink.', logo: 'M4 10V4h6 M14 4h6v6 M20 14v6h-6 M10 20H4v-6 M8 16l8-8' },
  { key: 'terminal', name: 'Green Screen', detail: 'Phosphor green, squared keys and fine rules.', logo: 'M4 5h16v14H4z M7 9l3 3-3 3 M12 15h5' },
  { key: 'cassette', name: 'Cassette Deck', detail: 'Warm ivory, tobacco brown and vermilion.', logo: 'M3 6h18v12H3z M8 11h8 M7 15h10l2 3H5z M8 10v2 M16 10v2' },
  { key: 'blueprint', name: 'Blueprint', detail: 'Cobalt, pale blue and precise grid lines.', logo: 'M4 8V4h4 M16 4h4v4 M20 16v4h-4 M8 20H4v-4 M12 7v10 M7 12h10' },
  { key: 'pixel', name: 'Pixel Office', detail: 'Putty gray, ink and periwinkle with stepped edges.', logo: 'M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M7 15h4v-4h4V7h2' }
];

const glyphs = {
  region: 'M3 7V3h4 M13 3h4v4 M17 13v4h-4 M7 17H3v-4',
  free: 'M4 14c-5-6 6-14 11-10 7 6-2 13-8 10s2-8 4-5l-5 7',
  window: 'M3 4h14v12H3z M3 8h14',
  display: 'M2 4h16v10H2z M7 17h6 M10 14v3',
  delay: 'M10 5v5l3 2 M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14z',
  pen: 'M4 13l9-9 3 3-9 9H4z M11 6l3 3',
  copy: 'M7 7h10v10H7z M4 13H3V3h10v1',
  save: 'M4 3h10l3 3v11H3V3z M6 3v5h7V3 M6 17v-6h8v6',
  more: 'M5 10h.01 M10 10h.01 M15 10h.01',
  settings: 'M3 5h14 M3 10h14 M3 15h14 M7 3v4 M13 8v4 M8 13v4'
};
const icon = (name) => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${glyphs[name]}"/></svg>`;
const logo = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const tool = (key, label, group) => `<button type="button" data-tool="${key}" ${group || ''} title="${label}" aria-label="${label}">${icon(key)}</button>`;
const modes = [['region', 'Region'], ['free', 'Freeform'], ['window', 'Window'], ['display', 'Display']];
const panels = {
  delay: ['No delay', '3 seconds', '5 seconds', '10 seconds'],
  pen: ['Pen', 'Highlight', 'Erase', 'Shapes', 'Emoji', 'Crop', 'Undo', 'Redo', 'Text', 'Redact'],
  playback: ['Play', 'Export video', 'Export GIF', 'Open in editor'],
  more: ['Share', 'Print', 'Open in editor', 'Color picker', 'Smart frame', 'Extract text'],
  settings: ['Shortcuts', 'Auto-copy', 'Auto-save', 'Save folder', 'Microphone', 'System audio']
};

for (const { key, name, detail, logo: mark } of directions) {
  const study = document.createElement('article');
  study.className = `study ${key}`;
  study.innerHTML = `
  <header class="caption"><h2>${name}</h2><p>${detail}</p></header>
  <div class="app">
    <div class="toolbar" role="group" aria-label="Capture toolbar">
      <div class="wordmark">${logo(mark)}<span>snipd</span></div>
      <div class="group" aria-label="Capture type">
        <button type="button" data-kind="Screenshot" aria-pressed="true">Screenshot</button>
        <button type="button" data-kind="Record" aria-pressed="false">Record</button>
      </div>
      <div class="group" aria-label="Capture mode">
        ${modes.map(([mode, label], index) => tool(mode, label, `data-mode aria-pressed="${index === 0}"`)).join('')}
      </div>
      <div class="group capture-actions">
        ${tool('delay', 'Capture delay', 'aria-expanded="false"')}
        <button type="button" class="primary" data-tool="start">Capture</button>
      </div>
      <div class="group">
        ${tool('pen', 'Markup', 'aria-expanded="false"')}
        ${tool('copy', 'Copy')}
        ${tool('save', 'Save')}
        ${tool('more', 'More actions', 'aria-expanded="false"')}
        ${tool('settings', 'Settings', 'aria-expanded="false"')}
      </div>
    </div>
    <div class="panel" hidden></div>
    <div class="preview">
      <div class="preview-label"><span>Latest capture</span><span>960 × 540 px</span></div>
      <div class="canvas">
        <svg viewBox="0 0 288 120" class="sample" aria-label="Sample screenshot of an abstract mountain landscape" role="img">
          <rect width="288" height="120" class="sky"/>
          <circle cx="208" cy="38" r="20" class="sun"/>
          <path d="M0 99 77 29l80 71 51-32 80 33v19H0z" class="mountains"/>
          <path d="M0 111 53 79l30 15 24-15 54 34 46-20 43 16 38-22v33H0z" class="ground"/>
          <path d="M0 20h288 M0 40h288 M0 60h288 M0 80h288 M0 100h288" class="sample-lines"/>
        </svg>
      </div>
      <div class="preview-label status" role="status">Ready</div>
    </div>
  </div>
  <div class="elements" aria-label="Design elements">
    <div class="badge" aria-label="snipd app icon">${logo(mark)}</div>
    <div class="element-buttons" aria-label="Button states">
      <span class="example">Default</span><span class="example active">Selected</span><span class="example primary">Capture</span><span class="example disabled">Disabled</span>
    </div>
    <div class="swatches" aria-label="Color palette"><i></i><i></i><i></i><i></i></div>
  </div>`;

  const panel = study.querySelector('.panel');
  const status = study.querySelector('.status');
  const start = study.querySelector('[data-tool="start"]');
  const markup = study.querySelector('[data-tool="pen"]');
  const modeButtons = [...study.querySelectorAll('[data-mode]')];
  const kindButtons = [...study.querySelectorAll('[data-kind]')];
  let recording = false;
  let recorded = false;
  let kind = 'Screenshot';
  let mode = 'Region';
  let delay = 'No delay';
  let openButton;

  function closePanel() {
    panel.hidden = true;
    openButton?.setAttribute('aria-expanded', 'false');
    openButton = undefined;
  }

  study.addEventListener('keydown', event => {
    if (event.key === 'Escape' && openButton) {
      openButton.focus();
      closePanel();
    }
  });

  study.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.option) {
      if (openButton.dataset.tool === 'delay') delay = button.textContent;
      status.textContent = `${button.textContent} · mockup`;
      openButton.focus();
      closePanel();
      return;
    }

    if (button === openButton) { closePanel(); return; }
    closePanel();
    if (button.dataset.kind) {
      kind = button.dataset.kind;
      kindButtons.forEach(tab => tab.setAttribute('aria-pressed', tab === button));
      modeButtons.forEach((tab, index) => { tab.disabled = kind === 'Record' && index !== 0; });
      if (kind === 'Record') modeButtons[0].click();
      start.textContent = kind === 'Record' ? 'Start' : 'Capture';
      return;
    }
    if (button.hasAttribute('data-mode')) {
      mode = button.getAttribute('aria-label');
      modeButtons.forEach(tab => tab.setAttribute('aria-pressed', tab === button));
      status.textContent = `${mode} selected`;
      return;
    }

    const action = button.dataset.tool;
    if (action === 'start') {
      if (kind === 'Record') {
        recording = !recording;
        kindButtons[0].disabled = recording;
        start.textContent = recording ? 'Stop' : 'Start';
        if (recording) { status.textContent = 'Recording · mockup'; return; }
      }
      recorded = kind === 'Record';
      markup.setAttribute('aria-label', recorded ? 'Playback' : 'Markup');
      markup.title = recorded ? 'Playback' : 'Markup';
      status.textContent = recorded ? 'Recording ready · mockup' : `${mode} capture · ${delay.toLowerCase()}`;
      study.querySelector('.preview-label span').textContent = recorded ? 'Latest recording' : 'Latest capture';
      return;
    }
    const options = panels[action === 'pen' && recorded ? 'playback' : action];
    if (options) {
      openButton = button;
      button.setAttribute('aria-expanded', 'true');
      panel.innerHTML = options.map(label => `<button type="button" data-option>${label}</button>`).join('');
      panel.hidden = false;
      panel.querySelector('button').focus();
      return;
    }
    status.textContent = `${button.getAttribute('aria-label')} · mockup`;
  });
  document.getElementById('studies').append(study);
}
