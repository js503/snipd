const api = window.snipd;
const frame = document.getElementById('frame');
const selection = document.getElementById('selection');
const trace = document.getElementById('trace');
const hint = document.getElementById('instruction');
let start;
let points;
let mode;

api.frame().then(async source => {
  mode = source.mode;
  hint.textContent = mode === 'freeform' ? 'Draw around the area to capture' : 'Drag to capture';
  frame.src = source.image;
  await frame.decode();
  api.ready();
}).catch(api.cancel);

function point(event) {
  return {
    x: Math.max(0, Math.min(innerWidth, event.clientX)),
    y: Math.max(0, Math.min(innerHeight, event.clientY))
  };
}

function bounds() {
  return points.reduce((box, { x, y }) => ({
    left: Math.min(box.left, x), top: Math.min(box.top, y),
    right: Math.max(box.right, x), bottom: Math.max(box.bottom, y)
  }), { left: innerWidth, top: innerHeight, right: 0, bottom: 0 });
}

function freeformPng(box) {
  const sx = frame.naturalWidth / innerWidth;
  const sy = frame.naturalHeight / innerHeight;
  const left = Math.floor(box.left * sx);
  const top = Math.floor(box.top * sy);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(box.right * sx) - left;
  canvas.height = Math.ceil(box.bottom * sy) - top;
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  points.forEach(({ x, y }, i) => ctx[i ? 'lineTo' : 'moveTo'](x * sx - left, y * sy - top));
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(frame, -left, -top);
  return canvas.toDataURL();
}

window.addEventListener('keydown', event => {
  if (event.key === 'Escape') api.cancel();
});
window.addEventListener('pointerdown', event => {
  if (event.button !== 0 || start !== undefined) return;
  start = event.pointerId;
  points = [point(event)];
  document.body.setPointerCapture(event.pointerId);
});
window.addEventListener('pointermove', event => {
  if (start !== event.pointerId) return;
  if (mode === 'freeform') {
    points.push(point(event));
    trace.setAttribute('points', points.map(({ x, y }) => `${x},${y}`).join(' '));
    return;
  }
  points[1] = point(event);
  const { left, top, right, bottom } = bounds();
  selection.hidden = false;
  Object.assign(selection.style, {
    left: `${left}px`, top: `${top}px`,
    width: `${right - left}px`, height: `${bottom - top}px`
  });
});
window.addEventListener('pointerup', event => {
  if (start !== event.pointerId) return;
  if (mode === 'freeform') points.push(point(event));
  else points[1] = point(event);
  const box = bounds();
  start = undefined;
  if (box.right - box.left < 3 || box.bottom - box.top < 3 || (mode === 'freeform' && points.length < 3)) {
    selection.hidden = true;
    trace.removeAttribute('points');
    return;
  }
  api.commit({
    left: box.left / innerWidth, top: box.top / innerHeight,
    right: box.right / innerWidth, bottom: box.bottom / innerHeight,
    mask: mode === 'freeform' ? freeformPng(box) : undefined
  });
});
window.addEventListener('pointercancel', () => api.cancel());
