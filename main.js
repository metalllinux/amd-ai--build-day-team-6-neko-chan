const { app, BrowserWindow, Tray, Menu, nativeImage, shell } = require("electron");
const path = require("path");
const fs = require("fs");

let mainWindow = null;
let tray = null;
const isDev = !app.isPackaged;
const PORT = 3000;
const APP_URL = isDev ? `http://localhost:${PORT}` : `file://${path.join(__dirname, "out", "index.html")}`;

process.env.AIAND_API_KEY = fs.readFileSync(path.join(__dirname, ".env.local"), "utf-8").split("=")[1]?.trim() || process.env.AIAND_API_KEY;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1000,
    minHeight: 620,
    title: "ねこちゃん — Sales Agent",
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 12, y: 12 },
    vibrancy: "sidebar",
    visualEffectState: "active",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL(APP_URL);
  } else {
    mainWindow.loadFile(APP_URL);
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  mainWindow.webContents.on("new-window", ({ url }) => {
    shell.openExternal(url);
  });
}

function createTray() {
  // SVG cat face icon for tray (simple pixel-perfect shape)
  const iconSize = 20;
  const svg = `<svg width="${iconSize}" height="${iconSize}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M52 56V38C52 24 44 16 32 16C20 16 12 24 12 38V56L22 50L32 54L42 50L52 56Z" fill="white"/>
    <path d="M18 36L8 32L10 20L20 24L18 36ZM46 36L56 32L54 20L44 24L46 36Z" fill="white"/>
    <circle cx="24" cy="32" r="3" fill="white"/>
    <circle cx="40" cy="32" r="3" fill="white"/>
    <path d="M28 40L32 44L36 40" stroke="white" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M20 256V240C20 226 26 218 38 218C50 218 56 226 56 240V256L46 250L36 254L26 250L20 256Z" fill="none"/>
  </svg>`;

  const icon = nativeImage.createFromDataURL("data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"));
  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "ねこちゃん を開く",
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        } else {
          createWindow();
        }
      },
    },
    { type: "separator" },
    { label: "終了", role: "quit" },
  ]);

  tray.setToolTip("ねこちゃん — Sales Agent");
  tray.setContextMenu(contextMenu);

  tray.on("click", () => {
    if (mainWindow) {
      mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    } else {
      createWindow();
    }
  });
}

app.whenReady().then(() => {
  createTray();
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (mainWindow === null) {
    if (tray) return;
    createWindow();
  }
});

app.on("before-quit", () => {
  if (tray) {
    tray.destroy();
    tray = null;
  }
});
