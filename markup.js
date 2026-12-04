(() => {
  const canvas = get('editor');
  const image = get('image');
  const tools = get('edit-tools');
  const ctx = canvas.getContext('2d');
  let history = [];
  let pointer;
  let position = 0;
  let tool = 'pen';

  function setTool(value) {
    tool = value;
    for (const button of tools.querySelectorAll('[data-tool]')) {
      button.setAttribute('aria-pressed', button.dataset.tool === tool);
    }
  }

  function draw(operation) {
    const { kind, points } = operation;
    const [a] = points;
    const b = points.at(-1);
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const width = Math.abs(a.x - b.x);
    const height = Math.abs(a.y - b.y);
    const unit = Math.max(1, canvas.width / 640);
    ctx.lineWidth = 3 * unit;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#51419d';
    ctx.fillStyle = '#23232b';

    if (kind === 'crop') {
      if (width < 2 || height < 2) return;
      const patch = ctx.getImageData(x, y, width, height);
      canvas.width = patch.width;
      canvas.height = patch.height;
      ctx.putImageData(patch, 0, 0);
    } else if (kind === 'shape') {
      ctx.strokeRect(x, y, width, height);
    } else if (kind === 'redact') {
      ctx.fillRect(x, y, width, height);
    } else if (kind === 'emoji') {
      const r = 14 * unit;
      ctx.fillStyle = '#f5ce62';
      ctx.beginPath();
      ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#23232b';
      ctx.fillRect(a.x - 6 * unit, a.y - 4 * unit, 2 * unit, 3 * unit);
      ctx.fillRect(a.x + 4 * unit, a.y - 4 * unit, 2 * unit, 3 * unit);
      ctx.lineWidth = unit;
      ctx.strokeStyle = '#23232b';
      ctx.beginPath();
      ctx.arc(a.x, a.y + unit, 6 * unit, 0, Math.PI);
      ctx.stroke();
    } else {
      if (kind === 'highlight') {
        ctx.strokeStyle = '#ffde4e80';
        ctx.lineWidth = 14 * unit;
      }
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
      if (points.length === 1) ctx.lineTo(a.x + 0.1, a.y);
      ctx.stroke();
    }
  }

  function redraw() {
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    ctx.drawImage(image, 0, 0);
    const active = history.slice(0, position);
    const erased = new Set(active.filter(op => op.kind === 'erase').map(op => op.target));
    active.forEach((op, index) => { if (op.kind !== 'erase' && !erased.has(index)) draw(op); });
    get('undo').disabled = position === 0;
    get('redo').disabled = position === history.length;
  }

  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: Math.round(Math.max(0, Math.min(canvas.width, (event.clientX - bounds.left) * canvas.width / bounds.width))),
      y: Math.round(Math.max(0, Math.min(canvas.height, (event.clientY - bounds.top) * canvas.height / bounds.height)))
    };
  }

  function close() {
    pointer = undefined;
    history = [];
    position = 0;
    canvas.width = 0;
    canvas.height = 0;
    canvas.hidden = true;
    tools.hidden = true;
    image.hidden = false;
    document.body.classList.remove('editing');
  }

  action('markup', async () => {
    await image.decode();
    tools.hidden = false;
    image.hidden = true;
    canvas.hidden = false;
    document.body.classList.add('editing');
    setTool('pen');
    redraw();
  });
  action('cancel-edit', close);
  action('apply-edit', async () => {
    const data = canvas.toDataURL();
    close();
    await api.edit(data);
  });
  action('undo', () => { if (position) position--; redraw(); });
  action('redo', () => { if (position < history.length) position++; redraw(); });
  for (const button of tools.querySelectorAll('[data-tool]')) button.onclick = () => setTool(button.dataset.tool);
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer) return;
    const first = point(event);
    if (tool === 'erase') {
      const radius = Math.max(6, canvas.width / 72);
      const active = history.slice(0, position);
      const erased = new Set(active.filter(op => op.kind === 'erase').map(op => op.target));
      const lastCrop = active.findLastIndex(op => op.kind === 'crop');
      const candidate = active.findLastIndex((op, index) =>
        index > lastCrop && op.kind !== 'erase' && !erased.has(index) &&
        op.points.some(p => Math.hypot(p.x - first.x, p.y - first.y) <= radius));
      if (candidate >= 0) {
        history.splice(position, history.length, { kind: 'erase', target: candidate });
        position++;
        redraw();
      }
      return;
    }
    pointer = { id: event.pointerId, kind: tool, points: [first] };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    const next = point(event);
    if (pointer.kind === 'pen' || pointer.kind === 'highlight') {
      draw({ ...pointer, points: [pointer.points.at(-1), next] });
      pointer.points.push(next);
    } else if (pointer.kind !== 'emoji') pointer.points[1] = next;
  });
  canvas.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    pointer.points.push(point(event));
    history.splice(position, history.length, pointer);
    position++;
    pointer = undefined;
    redraw();
  });
  canvas.addEventListener('pointercancel', () => { pointer = undefined; redraw(); });
})();
