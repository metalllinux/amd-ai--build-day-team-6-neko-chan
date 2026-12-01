const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const { spawn } = require("child_process");

let mainWindow = null;
let pythonProcess = null;

const PYTHON_PORT = 8765;
const isDev = !app.isPackaged;

function startPythonBackend() {
  const backendPath = path.join(__dirname, "..", "backend", "main.py");

  pythonProcess = spawn("python3", [backendPath], {
    env: {
      ...process.env,
      DATA_DIR: path.join(__dirname, "..", "data"),
    },
    stdio: ["pipe", "pipe", "pipe"],
  });

  pythonProcess.stdout.on("data", (data) => {
    console.log(`[Python] ${data}`);
  });

  pythonProcess.stderr.on("data", (data) => {
    console.error(`[Python] ${data}`);
  });

  pythonProcess.on("error", (err) => {
    console.error("Failed to start Python:", err.message);
  });

  pythonProcess.on("close", (code) => {
    console.log(`Python exited with code ${code}`);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: "商談台帳 — Sales Agent",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: "hiddenInset",
    ...(process.platform === "darwin" ? {} : { frame: true }),
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
  } else {
    mainWindow.loadFile(path.join(__dirname, "dist", "index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// IPC handlers
ipcMain.handle("get-app-path", () => app.getPath("userData"));

app.whenReady().then(() => {
  startPythonBackend();

  // Wait a moment for Python to start
  setTimeout(createWindow, 1500);
});

app.on("window-all-closed", () => {
  if (pythonProcess) {
    pythonProcess.kill();
  }
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  if (pythonProcess) {
    pythonProcess.kill();
  }
});

app.on("active", () => {
  if (mainWindow === null) {
    createWindow();
  }
});
