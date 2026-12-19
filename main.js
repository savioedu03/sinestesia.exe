const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const sintese = require('./sintese-pc');

function criarJanela() {
  const win = new BrowserWindow({
    width: 1200,
    height: 750,
    backgroundColor: '#111111',
    icon: path.join(__dirname, 'icone.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname, 'www', 'index.html'));
}

app.whenReady().then(() => {
  ipcMain.handle('sintese:iniciar', () => sintese.iniciar());
  ipcMain.handle('sintese:gerar', (_e, dados) => sintese.gerar(dados));
  ipcMain.handle('sintese:parar', () => sintese.parar());
  ipcMain.handle('sintese:limpar', () => sintese.limpar());

  criarJanela();
});

app.on('window-all-closed', () => {
  sintese.parar();
  sintese.limpar();
  if (process.platform !== 'darwin') app.quit();
});
