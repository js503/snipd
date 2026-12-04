const path = require('node:path');

async function readText(png) {
  const { createWorker } = require('tesseract.js');
  const language = path.join(path.dirname(require.resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int');
  const worker = await createWorker('eng', 1, { langPath: language, cacheMethod: 'none' });
  try {
    const { data } = await worker.recognize(png, {}, { blocks: true, text: true });
    const redact = [];
    for (const block of data.blocks ?? []) {
      for (const paragraph of block.paragraphs) {
        for (const line of paragraph.lines) {
          // Phone numbers often span several OCR words.
          const text = line.words.map(word => word.text).join(' ');
          for (const match of text.matchAll(/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+?\d[\d() .-]{6,}\d)/gi)) {
            let offset = 0;
            for (const word of line.words) {
              const end = offset + word.text.length;
              if (offset < match.index + match[0].length && end > match.index) redact.push(word.bbox);
              offset = end + 1;
            }
          }
        }
      }
    }
    return { text: data.text, redact };
  } finally {
    await worker.terminate();
  }
}

module.exports = { readText };
