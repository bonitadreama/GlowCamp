const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, Menu, session, shell } = require("electron");

const APP_NAME = "GlowCamp";

app.setName(APP_NAME);

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    title: APP_NAME,
    backgroundColor: "#0a0d11",
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged
    }
  });

  window.loadFile(path.join(__dirname, "..", "index.html"));
  window.once("ready-to-show", () => window.show());

  const smokeOutputArg = process.argv.find((argument) =>
    argument.startsWith("--smoke-test-output=")
  );
  if (smokeOutputArg) {
    const outputPath = smokeOutputArg.slice("--smoke-test-output=".length);
    window.webContents.once("did-finish-load", async () => {
      try {
        const result = await window.webContents.executeJavaScript(`({
          title: document.title,
          padCount: document.querySelectorAll(".pad").length,
          protocol: window.location.protocol,
          audioContext: typeof AudioContext === "function",
          indexedDb: typeof indexedDB !== "undefined",
          microphoneApi: Boolean(navigator.mediaDevices?.getUserMedia)
        })`);
        fs.writeFileSync(outputPath, JSON.stringify({ ok: true, ...result }, null, 2));
        app.exit(0);
      } catch (error) {
        fs.writeFileSync(
          outputPath,
          JSON.stringify({ ok: false, error: error.message }, null, 2)
        );
        app.exit(1);
      }
    });
  }

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });
}

function installApplicationMenu() {
  const template = [
    {
      label: "File",
      submenu: [
        {
          label: "Quit GlowCamp",
          accelerator: "Alt+F4",
          click: () => app.quit()
        }
      ]
    },
    {
      label: "Edit",
      submenu: [
        { role: "undo" },
        { role: "redo" },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        { role: "selectAll" }
      ]
    },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" }
      ]
    },
    {
      label: "Help",
      submenu: [

        {
          label: `About ${APP_NAME}`,
          click: () => {
            const focused = BrowserWindow.getFocusedWindow();
            focused?.webContents.executeJavaScript(
              `window.alert("GlowCamp ${app.getVersion()}\\n\\nOpen-source loop launcher\\nMIT License")`
            );
          }
        }
      ]
    }
  ];

  if (!app.isPackaged) {
    template[2].submenu.push({ type: "separator" }, { role: "toggleDevTools" });
  }

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  const appSession = session.defaultSession;

  appSession.setPermissionCheckHandler((_webContents, permission, _origin, details) => {
    return permission === "media" && details.mediaType === "audio";
  });

  appSession.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    const microphoneOnly =
      permission === "media" &&
      Array.isArray(details.mediaTypes) &&
      details.mediaTypes.includes("audio") &&
      !details.mediaTypes.includes("video");
    callback(microphoneOnly);
  });

  installApplicationMenu();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
