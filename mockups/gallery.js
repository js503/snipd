const concepts = [
  ['axis', 'Axis', 'A centered command bar above the preview.'],
  ['rail', 'Rail', 'Capture modes on the left, with an open preview beside them.'],
  ['strip', 'Strip', 'Every control sits in one top toolbar.'],
  ['grid', 'Four-up', 'Four equally sized capture targets in a square grid.'],
  ['dock', 'Dock', 'A clear preview with the controls anchored below.'],
  ['column', 'Column', 'Full-width controls for a narrow utility window.'],
  ['console', 'Console', 'Keyboard shortcuts alongside the primary controls.'],
  ['split', 'Split', 'Capture and review get equal space.'],
  ['focus', 'Focus', 'One prominent capture button and a compact mode switcher.'],
  ['editor', 'Editor first', 'Markup sits beside the image. Capture stays at the top.']
];

const gallery = document.getElementById('gallery');
const modes = [['▧', 'Region'], ['⌁', 'Freeform'], ['▣', 'Window'], ['□', 'Display']];
const tools = ['Pen', 'Highlight', 'Erase', 'Shapes', 'Emoji', 'Crop', 'Undo', 'Redo', 'Text', 'Redact'];
const specimen = '<div class="specimen" aria-hidden="true"><div class="specimen-line"></div><div class="specimen-circle"></div><div class="specimen-square"></div><div class="specimen-bar"></div></div>';

const standalone = new URLSearchParams(location.search).get('view') === 'strip';
if (standalone) {
  document.body.classList.add('standalone');
  document.title = 'Stillshot · Strip';
}

for (const [direction, name, description] of concepts) {
  if (standalone && direction !== 'strip') continue;
  const article = document.createElement('article');
  article.innerHTML = `
    <header class="concept"><h2>${name}</h2><p>${description}</p></header>
    <div class="app ${direction}">
      <header class="title"><span></span><strong>Stillshot</strong><button type="button" data-action="settings" aria-label="Settings">⚙</button></header>
      <div class="workspace">
        <div class="capture">
          <div class="tabs" aria-label="Capture type">
            <button aria-pressed="true" data-kind="Screenshot">Screenshot</button><button aria-pressed="false" data-kind="Record">Record</button>
          </div>
          <div class="modes" aria-label="Capture mode">
            ${modes.map(([icon, label], index) => `<button data-mode="${label}" aria-pressed="${index === 0}"><span aria-hidden="true">${icon}</span> ${label}</button>`).join('')}
          </div>
          <div class="controls">
            <select aria-label="Capture delay"><option>No delay</option><option>3 seconds</option><option>5 seconds</option><option>10 seconds</option></select>
            <button class="primary" data-action="capture">Capture</button>
          </div>
          <div class="keys"><kbd>Ctrl/⌘ ⇧ F8</kbd> Capture <kbd>Esc</kbd> Cancel</div>
        </div>
        <section class="preview" aria-label="Capture preview">
          <div class="preview-top"><span>Latest capture</span><small>800 × 450</small></div>
          <div class="canvas">${specimen}</div>
          <div class="output"><button data-action="edit">Markup</button><button data-action="copy">Copy</button><button data-action="save">Save</button><button data-action="more" aria-label="More actions">⋯</button></div>
        </section>
      </div>
      <section class="drawer" hidden></section>
      <div class="status" role="status">Ready</div>
    </div>`;

  const app = article.querySelector('.app');
  const drawer = app.querySelector('.drawer');
  const status = app.querySelector('.status');
  const preview = app.querySelector('.preview-top span');
  const recordButton = app.querySelector('[data-kind="Record"]');
  if (direction === 'strip') {
    const title = app.querySelector('.title');
    const settings = title.querySelector('button');
    title.remove();
    app.querySelector('.capture').append(app.querySelector('.output'), settings);
  }
  const modeButtons = Array.from(app.querySelectorAll('[data-mode]'));
  let kind = 'Screenshot';
  let mode = 'Region';
  let capturedKind = 'Screenshot';
  let currentPanel = '';
  let recording = false;

  function panel(name, contents) {
    drawer.hidden = currentPanel === name;
    currentPanel = drawer.hidden ? '' : name;
    drawer.innerHTML = drawer.hidden ? '' : contents;
  }

  app.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.kind) {
      kind = button.dataset.kind;
      app.querySelectorAll('[data-kind]').forEach(tab => tab.setAttribute('aria-pressed', tab === button));
      modeButtons.forEach(option => { option.disabled = kind === 'Record' && option.dataset.mode !== 'Region'; });
      if (kind === 'Record') modeButtons[0].click();
      app.querySelector('.primary').textContent = kind === 'Record' ? 'Start recording' : 'Capture';
      return;
    }
    if (button.dataset.mode) {
      mode = button.dataset.mode;
      modeButtons.forEach(option => option.setAttribute('aria-pressed', option === button));
      return;
    }
    switch (button.dataset.action) {
      case 'capture':
        if (kind === 'Record') {
          recording = !recording;
          button.textContent = recording ? 'Stop recording' : 'Start recording';
          recordButton.previousElementSibling.disabled = recording;
          if (recording) { status.textContent = 'Recording preview'; return; }
        }
        capturedKind = kind;
        preview.textContent = capturedKind === 'Record' ? 'Latest recording' : 'Latest capture';
        status.textContent = `${mode} ${kind.toLowerCase()} preview`;
        app.querySelector('[data-action="edit"]').textContent = capturedKind === 'Record' ? 'Playback' : 'Markup';
        break;
      case 'edit':
        panel('edit', (capturedKind === 'Record' ? ['Play', 'Export video', 'Open in editor', 'Export GIF'] : tools).map(tool => `<button data-action="demo">${tool}</button>`).join(''));
        break;
      case 'settings':
        panel('settings', '<label><input type="checkbox" checked> Auto-copy</label><label><input type="checkbox"> Auto-save</label><label><input type="checkbox"> Microphone</label><label><input type="checkbox"> System audio</label><button data-action="demo">Save folder</button><button data-action="demo">Shortcuts</button>');
        break;
      case 'more':
        panel('more', ['Share', 'Print', 'Open in editor', 'Pick color', 'Smart frame', 'Extract text'].map(tool => `<button data-action="demo">${tool}</button>`).join(''));
        break;
      case 'copy':
      case 'save':
      case 'demo':
        status.textContent = `${button.textContent} · preview only`;
        break;
    }
  });
  gallery.append(article);
}
