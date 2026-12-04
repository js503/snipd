const { contextBridge, ipcRenderer } = require('electron');

const invoke = name => (...args) => ipcRenderer.invoke(name, ...args);
const listen = name => callback => ipcRenderer.on(name, (_event, value) => callback(value));

contextBridge.exposeInMainWorld('snipd', {
  state: invoke('dashboard:state'), capture: invoke('dashboard:capture'),
  copy: invoke('dashboard:copy'), save: invoke('dashboard:save'), edit: invoke('dashboard:edit'),
  settings: invoke('dashboard:settings'), saveSettings: invoke('dashboard:settings-save'), folder: invoke('dashboard:folder'),
  onCapture: listen('capture:updated'), onError: listen('capture:error'), onStatus: listen('capture:status'),
  ocr: invoke('dashboard:ocr'), copyText: invoke('dashboard:copy-text'), print: invoke('dashboard:print'),
  frame: invoke('selection:frame'), windows: invoke('selection:windows'), selectWindow: invoke('selection:window'),
  recordConfig: invoke('record:config'), recordChunk: invoke('record:chunk'),
  recordDone: invoke('record:done'), recordOpen: invoke('record:open'),
  ready: invoke('selection:ready'), cancel: invoke('selection:cancel'), commit: invoke('selection:commit')
});
