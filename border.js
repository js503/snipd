function validateBorder(style) {
  if (!style) return null;
  const { color, width, radius } = style;
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color) ||
      !Number.isInteger(width) || width < 1 || width > 24 ||
      !Number.isInteger(radius) || radius < 0 || radius > 48) {
    throw new Error('Invalid border style.');
  }
  return { color, width, radius };
}

// Electron bitmaps are premultiplied BGRA. Copy whole rows, then blend only the corners.
function addBorder(image, style, nativeImage) {
  if (!style) return image;
  const { width: pad, color, radius } = style;
  const { width: w, height: h } = image.getSize();
  const width = w + 2 * pad;
  const height = h + 2 * pad;
  const pixels = image.toBitmap();
  if (pixels.length !== w * h * 4) throw new Error("Unexpected capture dimensions.");
  const ink = Buffer.from(color.slice(1), 'hex').reverse();
  const row = Buffer.alloc(width * 4, Buffer.from([...ink, 255]));
  const out = Buffer.allocUnsafe(width * height * 4);
  for (let y = 0; y < height; y++) {
    const offset = y * width * 4;
    if (y < pad || y >= h + pad) {
      row.copy(out, offset);
      continue;
    }
    row.copy(out, offset, 0, pad * 4);
    pixels.copy(out, offset + pad * 4, (y - pad) * w * 4, (y - pad + 1) * w * 4);
    row.copy(out, offset + (w + pad) * 4, 0, pad * 4);
  }
  const r = Math.min(radius, width / 2, height / 2);
  for (let y = 0; y < Math.floor(r); y++) {
    for (let x = 0; x < Math.floor(r); x++) {
      const depth = r + 0.5 - Math.hypot(r - x - 0.5, r - y - 0.5);
      if (depth >= pad + 1) continue;
      const alpha = Math.max(0, Math.min(1, depth));
      const source = Math.max(0, depth - pad);
      for (const cy of [y, height - 1 - y]) {
        for (const cx of [x, width - 1 - x]) {
          const i = (cy * width + cx) * 4;
          for (let k = 0; k < 4; k++) {
            out[i+k] = Math.round(out[i+k] * source + (ink[k] ?? 255) * (alpha - source));
          }
        }
      }
    }
  }
  return nativeImage.createFromBitmap(out, { width, height });
}

module.exports = { validateBorder, addBorder };
