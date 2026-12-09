function cropSelection(image, rect, points, nativeImage) {
  const { width, height } = image.getSize();
  const x = Math.floor(rect.left * width);
  const y = Math.floor(rect.top * height);
  const area = { x, y, width: Math.ceil(rect.right * width) - x, height: Math.ceil(rect.bottom * height) - y };
  const crop = image.crop(area);
  if (!points) return crop;

  const bitmap = crop.toBitmap();
  const edges = points.map(([u, v], i) => {
    const [nextU, nextV] = points[(i + 1) % points.length];
    const x0 = u * width - x;
    const y0 = v * height - y;
    const y1 = nextV * height - y;
    if (y0 === y1) return null;
    return { x0, y0, y1, slope: ((nextU - u) * width) / (y1 - y0) };
  }).filter(Boolean);
  for (let row = 0; row < area.height; row++) {
    const line = row + 0.5;
    const crossings = [];
    for (const edge of edges) {
      if (line >= Math.min(edge.y0, edge.y1) && line < Math.max(edge.y0, edge.y1)) {
        crossings.push(edge.x0 + (line - edge.y0) * edge.slope);
      }
    }
    crossings.sort((a, b) => a - b);
    const offset = row * area.width * 4;
    let previous = 0;
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const start = Math.max(0, Math.min(area.width, Math.ceil(crossings[i] - 0.5)));
      const end = Math.max(start, Math.min(area.width, Math.ceil(crossings[i + 1] - 0.5)));
      bitmap.fill(0, offset + previous * 4, offset + start * 4);
      previous = end;
    }
    bitmap.fill(0, offset + previous * 4, offset + area.width * 4);
  }
  return nativeImage.createFromBitmap(bitmap, { width: area.width, height: area.height });
}

module.exports = { cropSelection };
