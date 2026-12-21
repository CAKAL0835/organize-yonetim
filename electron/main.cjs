// Organize Yönetim — masaüstü (Windows) kabuğu.
// Vite derlemesini (dist/) yerel dosyadan açar; Node erişimi kapalı, sayfa yalıtılmış çalışır.
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');

const isDev = process.argv.includes('--dev');

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 380,
    minHeight: 600,
    title: 'Organize Yönetim',
    backgroundColor: '#0a0c12',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      spellcheck: false
    }
  });

  // Dış bağlantılar (ör. ilan fotoğrafı) varsayılan tarayıcıda açılır; uygulama penceresi başka siteye gitmez.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://') && !url.startsWith('http://localhost:5180')) {
      e.preventDefault();
      if (/^https:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  if (isDev) win.loadURL('http://localhost:5180');
  else win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

Menu.setApplicationMenu(null);

// Electron, uygulama adını ("Organize Yönetim") tarayıcı kimliğine (User-Agent) ekler. HTTP başlıkları
// Latin-1 gönderildiği için "ö" geçersiz UTF-8 olur; Supabase oturumu kaydederken
// "invalid byte sequence for encoding UTF8" hatasıyla girişi reddeder. Kimliği yalnızca ASCII yapıyoruz.
app.userAgentFallback = app.userAgentFallback
  .replace(/[^\x20-\x7e]/g, (ch) => ch.normalize('NFD').replace(/[^\x20-\x7e]/g, ''))
  .replace(/\s+/g, ' ');

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
