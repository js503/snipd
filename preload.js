const { contextBridge, ipcRenderer } = require('electron');

const invoke = name => (...args) => ipcRenderer.invoke(name, ...args);
const listen = name => callback => ipcRenderer.on(name, (_event, value) => callback(value));

contextBridge.exposeInMainWorld('snipd', {
  version: invoke('dashboard:update-version'), checkUpdate: invoke('dashboard:update-check'), downloadUpdate: invoke('dashboard:update-download'),
  state: invoke('dashboard:state'), capture: invoke('dashboard:capture'),
  listWindows: invoke('dashboard:window-list'), clearWindows: invoke('dashboard:window-clear'),
  captureWindow: invoke('dashboard:window-capture'),
  copy: invoke('dashboard:copy'), save: invoke('dashboard:save'), edit: invoke('dashboard:edit'),
  settings: invoke('dashboard:settings'), closeSettings: invoke('dashboard:settings-close'), saveSettings: invoke('dashboard:settings-save'), folder: invoke('dashboard:folder'),
  onCapture: listen('capture:updated'), onError: listen('capture:error'), onStatus: listen('capture:status'),
  ocr: invoke('dashboard:ocr'), copyText: invoke('dashboard:copy-text'), print: invoke('dashboard:print'),
  mode: invoke('selection:mode'), windows: invoke('selection:windows'), selectWindow: invoke('selection:window'),
  recordConfig: invoke('record:config'), recordChunk: invoke('record:chunk'),
  recordDone: invoke('record:done'), recordOpen: invoke('record:open'),
  ready: invoke('selection:ready'), cancel: invoke('selection:cancel'), commit: invoke('selection:commit')
});
