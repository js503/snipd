(() => {
  const get = id => document.getElementById(id);
  const panel = get('border-panel');
  const image = get('image');
  const saved = get('saved');
  const storage = 'snipd.border.presets.v1';
  const defaults = { color: '#187d77', width: 6, radius: 17 };
  const presets = new Map([
    ['Soft teal', defaults],
    ['Ink', { color: '#242538', width: 2, radius: 0 }],
    ['Paper', { color: '#ffffff', width: 10, radius: 0 }]
  ]);
  const builtins = presets.size;
  let style = defaults;
  let enabled = false;
  let size;
  let available;
  const note = text => { get('notice').textContent = text; };

  function addPreset(name, value) {
    presets.set(name, value);
    saved.add(new Option(name, name));
  }
  saved.add(new Option('Custom', ''));
  for (const [name, value] of presets) addPreset(name, value);
  try {
    for (const [name, value] of JSON.parse(localStorage.getItem(storage) || '[]')) {
      if (typeof name === 'string' && !presets.has(name) && /^#[a-f0-9]{6}$/i.test(value.color) &&
          Number.isInteger(value.width) && value.width >= 1 && value.width <= 24 &&
          Number.isInteger(value.radius) && value.radius >= 0 && value.radius <= 48) addPreset(name, value);
    }
  } catch { note('Could not load saved presets.'); }

  // Fit the complete frame into the preview. Full resolution work happens only on output.
  function preview() {
    if (!size || !available) return;
    const pad = enabled ? style.width : 0;
    const width = size.width + pad * 2;
    const height = size.height + pad * 2;
    const scale = Math.min(1, available.width / width, available.height / height);
    get('size').textContent = width + ' × ' + height + ' px';
    image.style.width = width * scale + 'px';
    image.style.height = height * scale + 'px';
    image.style.border = enabled ? pad * scale + 'px solid ' + style.color : 'none';
    image.style.borderRadius = enabled ? style.radius * scale + 'px' : '0';
  }
  new ResizeObserver(([entry]) => {
    available = entry.contentRect;
    preview();
  }).observe(image.parentElement);
  window.showBorderSize = value => { size = value; preview(); };

  function render() {
    get('toggle').setAttribute('aria-pressed', enabled);
    get('color').value = style.color;
    get('hex').value = style.color.toUpperCase();
    for (const id of ['width', 'radius']) {
      get(id).value = style[id];
      get(id).nextElementSibling.value = style[id] + ' px';
    }
    for (const button of panel.querySelectorAll('.sw')) {
      button.classList.toggle('on', button.dataset.color === style.color);
    }
    preview();
  }
  function apply(value, name = '', active = true) {
    style = value;
    saved.value = name;
    enabled = active;
    note('');
    render();
    window.snipd.border(enabled ? style : null).catch(error => note(error.message));
  }
  function setOpen(open) {
    panel.hidden = !open;
    get('more').setAttribute('aria-expanded', open);
  }
  get('more').onclick = () => setOpen(panel.hidden);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]')) setOpen(false);
  });
  get('toggle').onclick = () => apply(style, saved.value, !enabled);
  get('reset').onclick = () => apply(defaults, 'Soft teal');
  saved.onchange = () => { if (saved.value) apply(presets.get(saved.value), saved.value); };
  for (const id of ['width', 'radius']) {
    get(id).oninput = () => apply({ ...style, [id]: Number(get(id).value) });
  }

  const pick = color => apply({ ...style, color: color.toLowerCase() });
  for (const [label, color] of Object.entries({
    Ink: '#242538', Violet: '#5743bd', Coral: '#e76650', Teal: '#187d77', White: '#ffffff'
  })) {
    const button = document.createElement('button');
    button.className = 'sw';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.dataset.color = color;
    button.style.setProperty('--c', color);
    button.onclick = () => pick(color);
    panel.querySelector('.colors').append(button);
  }
  get('color').oninput = event => pick(event.target.value);
  get('hex').onchange = event => {
    const value = event.target.value.trim().replace(/^#/, '');
    if (/^[a-f0-9]{6}$/i.test(value)) pick('#' + value);
    else { render(); note('Use six hex digits, like #187D77.'); }
  };
  get('hex').onkeydown = event => { if (event.key === 'Enter') event.target.blur(); };
  get('drop').onclick = async () => {
    if (!window.EyeDropper) return get('color').click();
    try { pick((await new EyeDropper().open()).sRGBHex); }
    catch (error) {
      if (error.name !== 'AbortError') note('Use the color swatch or enter a hex value.');
    }
  };
  get('border-form').onsubmit = event => {
    event.preventDefault();
    const name = get('preset-name').value.trim();
    if (!name || [...presets.keys(), 'Custom'].some(key => key.toLowerCase() === name.toLowerCase())) {
      return note('Choose a unique preset name.');
    }
    try {
      const entries = [...presets].slice(builtins);
      entries.push([name, style]);
      localStorage.setItem(storage, JSON.stringify(entries));
      addPreset(name, style);
      get('preset-name').value = '';
      apply(style, name);
      note('Saved “' + name + '”.');
    } catch { note('Could not save this preset.'); }
  };
  saved.value = 'Soft teal';
  render();
  window.snipd.border().then(value => {
    if (!value) return;
    enabled = true;
    style = value;
    saved.value = [...presets].find(([, p]) => p.width === value.width &&
      p.radius === value.radius && p.color === value.color)?.[0] || '';
    render();
  }).catch(error => note(error.message));
})();
