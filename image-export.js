const path = require('node:path');
const { nativeImage } = require('electron');

const qualities = [95, 80, 60];
const formats = {
  png: { name: 'PNG image (lossless)', extensions: ['png'] },
  jpg: { name: 'JPEG image (compressed)', extensions: ['jpg', 'jpeg'] }
};

function saveFormat(value) {
  return value === 'jpg' ? 'jpg' : 'png';
}

function jpegQuality(value) {
  return qualities.includes(value) ? value : 80;
}

function saveTarget(filePath, defaultFormat) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return { filePath, format: 'png' };
  if (ext === '.jpg' || ext === '.jpeg') return { filePath, format: 'jpg' };
  const format = saveFormat(defaultFormat);
  return { filePath: filePath + '.' + format, format };
}

function encode(image, format, quality) {
  if (format !== 'jpg') return image.toPNG();
  const bitmap = image.toBitmap();
  let transparent = false;
  for (let i = 3; i < bitmap.length; i += 4) {
    const alpha = bitmap[i];
    if (alpha === 255) continue;
    // Electron stores premultiplied pixels. Add the missing white contribution.
    const white = 255 - alpha;
    bitmap[i - 3] += white;
    bitmap[i - 2] += white;
    bitmap[i - 1] += white;
    bitmap[i] = 255;
    transparent = true;
  }
  const opaque = transparent ? nativeImage.createFromBitmap(bitmap, image.getSize()) : image;
  return opaque.toJPEG(jpegQuality(quality));
}

module.exports = { encode, formats, jpegQuality, saveFormat, saveTarget };
