const koffi = require('koffi');

const user = koffi.load('user32.dll');
const gdi = koffi.load('gdi32.dll');
const dwm = koffi.load('dwmapi.dll');
const crt = koffi.load('msvcrt.dll');
const copyMemory = crt.func('void *memcpy(void *dest, const void *source, size_t length)');
const getDC = user.func('void * __stdcall GetDC(void *window)');
const releaseDC = user.func('int __stdcall ReleaseDC(void *window, void *dc)');
const getWindowRect = user.func('int __stdcall GetWindowRect(void *window, void *rect)');
const isIconic = user.func('int __stdcall IsIconic(void *window)');
const printWindow = user.func('int __stdcall PrintWindow(void *window, void *dc, uint32_t flags)');
const compatibleDC = gdi.func('void * __stdcall CreateCompatibleDC(void *dc)');
const deleteDC = gdi.func('int __stdcall DeleteDC(void *dc)');
const selectObject = gdi.func('void * __stdcall SelectObject(void *dc, void *object)');
const deleteObject = gdi.func('int __stdcall DeleteObject(void *object)');
const createBitmap = gdi.func('void * __stdcall CreateDIBSection(void *dc, void *info, uint32_t usage, _Out_ void **pixels, void *section, uint32_t offset)');
const copyPixels = gdi.func('int __stdcall BitBlt(void *dest, int x, int y, int w, int h, void *source, int sx, int sy, uint32_t rop)');
const flushGdi = gdi.func('int __stdcall GdiFlush()');
const flushDesktop = dwm.func('int __stdcall DwmFlush()');

const kernel = koffi.load('kernel32.dll');
const createWindow = user.func('void * __stdcall CreateWindowExW(uint32_t exStyle, str16 className, str16 name, uint32_t style, int x, int y, int w, int h, void *parent, void *menu, void *instance, void *data)');
let clipboardOwner;
const openClipboard = user.func('int __stdcall OpenClipboard(void *window)');
const emptyClipboard = user.func('int __stdcall EmptyClipboard()');
const setClipboardData = user.func('void * __stdcall SetClipboardData(uint32_t format, void *data)');
const closeClipboard = user.func('int __stdcall CloseClipboard()');
const globalAlloc = kernel.func('void * __stdcall GlobalAlloc(uint32_t flags, size_t bytes)');
const globalLock = kernel.func('void * __stdcall GlobalLock(void *memory)');
const globalUnlock = kernel.func('int __stdcall GlobalUnlock(void *memory)');
const globalFree = kernel.func('void * __stdcall GlobalFree(void *memory)');

function copyImage(image) {
  clipboardOwner ??= createWindow(0, 'STATIC', '', 0x80000000, 0, 0, 0, 0, null, null, null, null);
  if (!clipboardOwner) return false;
  const { width, height } = image.getSize();
  const bitmap = image.toBitmap();
  const header = Buffer.alloc(124);
  header.writeUInt32LE(header.length, 0);
  header.writeInt32LE(width, 4);
  header.writeInt32LE(-height, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(3, 16);
  header.writeUInt32LE(bitmap.length, 20);
  header.writeUInt32LE(0x00ff0000, 40);
  header.writeUInt32LE(0x0000ff00, 44);
  header.writeUInt32LE(0x000000ff, 48);
  header.writeUInt32LE(0xff000000, 52);
  header.writeUInt32LE(0x73524742, 56);
  header.writeUInt32LE(4, 108);

  const memory = globalAlloc(2, header.length + bitmap.length);
  if (!memory) return false;
  let transferred = false;
  try {
    const pointer = globalLock(memory);
    if (!pointer) return false;
    try {
      copyMemory(pointer, header, header.length);
      copyMemory(pointer + BigInt(header.length), bitmap, bitmap.length);
    } finally { globalUnlock(memory); }
    if (!openClipboard(clipboardOwner)) return false;
    try { transferred = Boolean(emptyClipboard() && setClipboardData(17, memory)); }
    finally { closeClipboard(); }
    return transferred;
  } finally {
    if (!transferred) globalFree(memory);
  }
}

const enumProc = koffi.proto('int __stdcall SnipdEnumWindowsProc(void *window, intptr_t data)');
const enumWindows = user.func('EnumWindows', 'int', [koffi.pointer(enumProc), 'intptr_t']);
const visible = user.func('int __stdcall IsWindowVisible(void *window)');
const title = user.func('int __stdcall GetWindowTextW(void *window, void *text, int chars)');
const owner = user.func('uint32_t __stdcall GetWindowThreadProcessId(void *window, _Out_ uint32_t *pid)');
const attribute = dwm.func('int __stdcall DwmGetWindowAttribute(void *window, uint32_t key, void *value, uint32_t length)');

function windows() {
  const result = [];
  const name = Buffer.alloc(1024);
  const cloaked = Buffer.alloc(4);
  const pid = [0];
  enumWindows(handle => {
    if (!visible(handle)) return 1;
    owner(handle, pid);
    if (pid[0] === process.pid) return 1;
    if (attribute(handle, 14, cloaked, 4) === 0 && cloaked.readUInt32LE(0)) return 1;
    const length = title(handle, name, name.length / 2);
    if (length) result.push({ name: name.toString('utf16le', 0, length * 2), id: `window:${handle}:0` });
    return 1;
  }, 0);
  return result;
}

async function grab(width, height, draw) {
  if (width < 1 || height < 1 || width * height > 100_000_000) throw new Error('Invalid capture size.');
  const source = getDC(null);
  if (!source) throw new Error('Could not get the desktop device context.');
  let destination, bitmap, previous;
  try {
    destination = compatibleDC(source);
    if (!destination) throw new Error('Could not allocate a capture context.');
    const info = Buffer.alloc(40);
    info.writeUInt32LE(40, 0);
    info.writeInt32LE(width, 4);
    info.writeInt32LE(-height, 8);
    info.writeUInt16LE(1, 12);
    info.writeUInt16LE(32, 14);
    const pixels = [null];
    bitmap = createBitmap(source, info, 0, pixels, null, 0);
    if (!bitmap || !pixels[0]) throw new Error('Could not allocate a capture bitmap.');
    previous = selectObject(destination, bitmap);
    if (!previous || !await draw(destination, source)) throw new Error('Windows could not capture these pixels.');
    flushGdi();
    const data = Buffer.allocUnsafe(width * height * 4);
    copyMemory(data, pixels[0], data.length);
    const words = new Uint32Array(data.buffer, data.byteOffset, width * height);
    for (let i = 0; i < words.length; i++) words[i] |= 0xff000000;
    return { width, height, data };
  } finally {
    if (previous) selectObject(destination, previous);
    if (bitmap) deleteObject(bitmap);
    if (destination) deleteDC(destination);
    releaseDC(null, source);
  }
}

function desktop(rect, sync) {
  if (sync) flushDesktop();
  const { x, y, width, height } = rect;
  return grab(width, height, (dest, source) => copyPixels(dest, 0, 0, width, height, source, x, y, 0x40cc0020));
}

async function window(id) {
  const match = /^window:(\d+):/.exec(id);
  if (!match) throw new Error('Invalid window ID.');
  const handle = koffi.as(BigInt(match[1]), 'void *');
  const rect = Buffer.alloc(16);
  if (!getWindowRect(handle, rect) || isIconic(handle)) throw new Error('Window is unavailable.');
  const width = rect.readInt32LE(8) - rect.readInt32LE(0);
  const height = rect.readInt32LE(12) - rect.readInt32LE(4);
  return grab(width, height, dest => new Promise((resolve, reject) => {
    printWindow.async(handle, dest, 2, (error, result) => error ? reject(error) : resolve(result));
  }));
}

module.exports = { desktop, window, windows, copyImage };
