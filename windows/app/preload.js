const {contextBridge, ipcRenderer} = require('electron');
const names = ['articles', 'save', 'remove', 'photo', 'removePhoto', 'exportPng', 'hasKey', 'setKey', 'ask', 'stop', 'link', 'theme', 'discord', 'hasDiscord', 'annonce', 'hasAnnonce', 'liens', 'saveLiens'];
contextBridge.exposeInMainWorld('studio', {...Object.fromEntries(names.map(n => [n, (...a) => ipcRenderer.invoke('studio:' + n, ...a)])), onFlux: f => { ipcRenderer.on('studio:flux', (e, id, texte) => f(id, texte)); }});
