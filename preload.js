// Only `electron` may be required here. Since Electron 20 a window without
// Node integration is sandboxed, and a sandboxed preload that requires `os` or
// `path` throws before it can expose anything, leaving the window with no way
// to reach the tasks file. Anything that needs Node lives in main.js.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('todayAPI', {
  saveTasks: (content) => ipcRenderer.send('save-tasks', content),
  updateTitle: (title) => ipcRenderer.send('update-title', title),
  openFile: () => ipcRenderer.send('open-file'),
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  completeSetup: (folderPath) => ipcRenderer.invoke('complete-setup', { folderPath }),
  changeTasksFile: () => ipcRenderer.invoke('change-tasks-file'),
  setOpenAtLogin: (enabled) => ipcRenderer.invoke('set-open-at-login', enabled),
  appendArchive: (payload) => ipcRenderer.invoke('append-archive', payload),
  ghostCaptureSubmit: (taskText) => ipcRenderer.send('ghost-capture-submit', taskText),
  ghostCaptureCancel: () => ipcRenderer.send('ghost-capture-cancel'),
  onInitialLoad: (callback) => ipcRenderer.on('initial-load', (_event, data) => callback(data)),
  onFileChanged: (callback) => ipcRenderer.on('file-changed', (_event, payload) => callback(payload)),
  onQuickCapture: (callback) => ipcRenderer.on('quick-capture', () => callback()),
  onGhostCaptureAdd: (callback) => ipcRenderer.on('ghost-capture-add', (_event, taskText) => callback(taskText))
});
