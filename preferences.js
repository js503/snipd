const { readFile, writeFile, rename } = require('node:fs/promises');
const path = require('node:path');

const modes = ['region', 'window', 'screen', 'freeform'];
const defaults = {
  keys: { region: 'CommandOrControl+Shift+F8', window: 'CommandOrControl+Shift+F9', screen: 'CommandOrControl+Shift+F10' },
  folder: '', autoSave: false, background: true, microphone: false, systemAudio: false
};

function preferences(app, globalShortcut, capture) {
  const file = path.join(app.getPath('userData'), 'preferences.json');
  let value = structuredClone(defaults);
  const registered = new Map();
  let writing = false;

  function bind(mode, key) {
    try {
      if (!globalShortcut.register(key, () => capture(mode))) return false;
      registered.set(mode, key);
      return true;
    } catch {
      return false;
    }
  }

  return {
    get value() { return value; },
    status: () => [...registered.keys()],
    async load() {
      try {
        const saved = JSON.parse(await readFile(file, 'utf8'));
        value = { ...defaults, ...saved, keys: { ...defaults.keys, ...saved.keys } };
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
            !/^(?:(?:CommandOrControl|Command|Control|Ctrl|Alt|Option|Shift|Super)\+)+(?:[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4])|PrintScreen)$/i.test(key)) {
          throw new Error('Enter a shortcut such as CommandOrControl+Shift+F8.');
        }
        keys[mode] = key;
      }
      const previous = [...registered.entries()];
      const restore = () => {
        globalShortcut.unregisterAll();
        registered.clear();
        previous.forEach(([mode, key]) => bind(mode, key));
      };
      writing = true;
      try {
        globalShortcut.unregisterAll();
        registered.clear();
        for (const [mode, key] of Object.entries(keys)) {
          if (!bind(mode, key)) throw new Error(`${key} is unavailable. Choose a different shortcut.`);
        }
        const next = {
          keys, folder: typeof input.folder === 'string' && path.isAbsolute(input.folder) ? input.folder : '',
          autoSave: input.autoSave === true, background: input.background === true,
          microphone: input.microphone === true, systemAudio: input.systemAudio === true
        };
        await writeFile(file + '.tmp', JSON.stringify(next, null, 2));
        await rename(file + '.tmp', file);
        value = next;
        return value;
      } catch (error) {
        restore();
        throw error;
      } finally {
        writing = false;
      }
    }
  };
}

module.exports = { modes, preferences };
