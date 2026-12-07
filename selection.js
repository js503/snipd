const api = window.snipd;
const selection = document.getElementById('selection');
const trace = document.getElementById('trace');
const hint = document.getElementById('instruction');
let start;
let points;
let mode;

api.mode().then(value => {
  mode = value;
  hint.textContent = mode === 'freeform' ? 'Draw around the area to capture' : 'Drag to capture';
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
    const next = point(event);
    if (points.length < 4095 && Math.hypot(next.x - points.at(-1).x, next.y - points.at(-1).y) >= 2) points.push(next);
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
    points: mode === 'freeform' ? points.map(({ x, y }) => [x / innerWidth, y / innerHeight]) : undefined
  });
});
window.addEventListener('pointercancel', () => api.cancel());
