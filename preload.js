const { contextBridge, ipcRenderer, clipboard } = require('electron');

contextBridge.exposeInMainWorld('SintesePC', {
  iniciar: () => ipcRenderer.invoke('sintese:iniciar'),
  gerar: (dados) => ipcRenderer.invoke('sintese:gerar', dados),
  parar: () => ipcRenderer.invoke('sintese:parar'),
  limpar: () => ipcRenderer.invoke('sintese:limpar'),
});

contextBridge.exposeInMainWorld('ClipboardPC', {
  read: async () => ({ value: clipboard.readText() }),
  write: async ({ string }) => { clipboard.writeText(string || ''); },
});
