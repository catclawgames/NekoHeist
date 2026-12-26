/* Neko Heist for Windows, Mac and Linux.
   The window opens the live game (so every update to the website reaches the app straight away) and falls back to a copy of the game
   bundled with the app when there's no connection. Google and Apple sign-in open in a small window of their own. */
const { app, BrowserWindow, Menu, shell, protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const SITE = 'https://catclawgames.github.io/nekoheist/';
const SITE_ORIGIN = new URL(SITE).origin;
const LOCAL = 'app://neko/index.html';
// sign-in pages that must open as a popup inside the app (Firebase's handler talks back to the game window through it)
const AUTH = [/(^|\.)accounts\.google\.com$/, /(^|\.)firebaseapp\.com$/, /(^|\.)appleid\.apple\.com$/, /(^|\.)google\.com$/];

// Google refuses to sign in from browsers that call themselves Electron: present as the plain Chrome this is
app.userAgentFallback = app.userAgentFallback.replace(/\s(Electron|neko-heist|Neko Heist)\/\S+/gi, '');

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();
let win = null, offline = false;

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 360, minHeight: 560,
    backgroundColor: '#0b0e1e', title: 'Neko Heist', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' }
  });
  win.once('ready-to-show', () => win.show());

  const goOffline = () => { if (offline) return; offline = true; win.loadURL(LOCAL); };
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => { if (isMain && code !== -3 && !offline) goOffline(); });
  win.loadURL(SITE).catch(goOffline);

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (AUTH.some(r => r.test(new URL(url).hostname))) {
        return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 700, autoHideMenuBar: true, backgroundColor: '#ffffff', parent: win } };
      }
    } catch (e) {}
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // links away from the game open in the normal browser
  win.webContents.on('will-navigate', (e, url) => {
    try { const o = new URL(url); if (o.origin === SITE_ORIGIN || o.protocol === 'app:') return; } catch (_) { return; }
    e.preventDefault(); shell.openExternal(url);
  });
  // F11 or Alt+Enter: full screen
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11' || (i.alt && i.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  // the bundled copy of the game, served as app://neko/...
  const root = path.join(__dirname, 'game');
  protocol.handle('app', req => {
    const p = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(root, p));
    if (!file.startsWith(root)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu' }, { role: 'editMenu' },
      { label: 'View', submenu: [{ role: 'togglefullscreen' }] }, { role: 'windowMenu' }
    ]));
  } else Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
