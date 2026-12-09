const { readFile, writeFile, rename } = require('node:fs/promises');
const path = require('node:path');
const { jpegQuality, saveFormat } = require('./image-export');

const startupModes = ['window', 'minimized', 'background'];
const modes = ['region', 'window', 'screen', 'freeform'];
const defaults = {
  keys: { region: 'CommandOrControl+Shift+F8', window: 'CommandOrControl+Shift+F9', screen: 'CommandOrControl+Shift+F10' },
  folder: '', autoSave: false, format: 'png', jpegQuality: 80, background: true, startAtLogin: false, startupMode: 'window', quietCapture: false, microphone: false, systemAudio: false
};

function preferences(app, globalShortcut, capture) {
  const file = path.join(app.getPath('userData'), 'preferences.json');
  let value = structuredClone(defaults);
  const registered = new Map();
  let writing = false;
  let paused = false;

  function bind(mode, key) {
    try {
      if (!globalShortcut.register(key, () => capture(mode))) return false;
      registered.set(mode, key);
      return true;
    } catch {
      return false;
    }
  }

  function unregister() {
    globalShortcut.unregisterAll();
    registered.clear();
  }

  return {
    get value() { return value; },
    status: () => [...registered.keys()],
    pause() {
      if (paused || writing) return;
      paused = true;
      unregister();
    },
    resume() {
      if (!paused) return;
      paused = false;
      if (!writing) for (const [mode, key] of Object.entries(value.keys)) bind(mode, key);
    },
    async load() {
      try {
        const saved = JSON.parse(await readFile(file, 'utf8'));
        value = { ...defaults, ...saved, keys: { ...defaults.keys, ...saved.keys },
          startupMode: startupModes.includes(saved.startupMode) ? saved.startupMode : defaults.startupMode,
          format: saveFormat(saved.format), jpegQuality: jpegQuality(saved.jpegQuality) };
      } catch (error) {
        if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) console.error(error.message);
      }
      for (const [mode, key] of Object.entries(value.keys)) bind(mode, key);
    },
    async save(input) {
      if (writing) throw new Error('Settings are already being saved.');
      const keys = {};
      for (const mode of Object.keys(defaults.keys)) {
        const key = input.keys?.[mode]?.trim();
        if (typeof key !== 'string' || key.length > 80 ||
            !/^(?:(?:(?:CommandOrControl|Command|Control|Ctrl|Alt|Option|Shift|Super)\+)+[A-Z0-9]|(?:(?:CommandOrControl|Command|Control|Ctrl|Alt|Option|Shift|Super)\+)*(?:F(?:[1-9]|1[0-9]|2[0-4])|PrintScreen|Up|Down|Left|Right|Home|End|PageUp|PageDown|Insert|Delete|Space))$/i.test(key)) {
          throw new Error('Choose a function key or hold a modifier and press another key.');
        }
        keys[mode] = key;
      }
      writing = true;
      try {
        unregister();
        const bindings = Object.entries(keys);
        for (const [mode, key] of bindings.filter(([mode, key]) => key === value.keys[mode])) {
          bind(mode, key);
        }
        for (const [mode, key] of bindings.filter(([mode, key]) => key !== value.keys[mode])) {
          if (!bind(mode, key)) throw new Error(`${key} is unavailable. Choose a different shortcut.`);
        }
        const next = {
          keys, folder: typeof input.folder === 'string' && path.isAbsolute(input.folder) ? input.folder : '',
          autoSave: input.autoSave === true, format: saveFormat(input.format), jpegQuality: jpegQuality(input.jpegQuality),
          startAtLogin: input.startAtLogin === true,
          startupMode: startupModes.includes(input.startupMode) ? input.startupMode : defaults.startupMode,
          background: input.background === true || (input.startAtLogin === true && input.startupMode === 'background'),
          quietCapture: input.quietCapture === true, microphone: input.microphone === true, systemAudio: input.systemAudio === true
        };
        await writeFile(file + '.tmp', JSON.stringify(next, null, 2));
        await rename(file + '.tmp', file);
        value = next;
        if (paused) unregister();
        return value;
      } catch (error) {
        unregister();
        if (!paused) for (const [mode, key] of Object.entries(value.keys)) bind(mode, key);
        throw error;
      } finally {
        writing = false;
      }
    }
  };
}

module.exports = { modes, preferences };
