import { app, BrowserWindow, dialog, ipcMain, nativeTheme } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

// Surface renderer failures in a user-visible dialog because a desktop app needs
// a clearer failure mode than silent terminal-only logging.
const reportWindowFailure = (window: BrowserWindow, title: string, detail: string) => {
    dialog.showMessageBox(window, {
        type: 'error',
        title,
        message: title,
        detail,
        buttons: ['OK']
    }).catch(() => undefined);
};

const createWindow = async () => {
    const window = new BrowserWindow({
        width: 1520,
        height: 980,
        minWidth: 1200,
        minHeight: 760,
        titleBarStyle: 'hiddenInset',
        backgroundColor: nativeTheme.shouldUseDarkColors ? '#0d1117' : '#f5f7fb',
        webPreferences: {
            // Keep Node.js out of the renderer and expose only the narrow bridge
            // defined in preload so file access stays explicitly mediated.
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    window.once('ready-to-show', () => {
        window.show();
        window.focus();
    });

    window.on('unresponsive', () => {
        reportWindowFailure(
            window,
            'Renderer became unresponsive',
            'The PDF workspace stopped responding. This is usually caused by an expensive render or a large document operation. Close and reopen the file if the UI does not recover.'
        );
    });

    window.webContents.on('render-process-gone', (_event, details) => {
        reportWindowFailure(
            window,
            'Renderer process failed',
            `Reason: ${details.reason}${details.exitCode ? `\nExit code: ${details.exitCode}` : ''}`
        );
    });

    window.webContents.on('console-message', (_event, level, message, line, sourceId) => {
        if (level >= 2 && !sourceId.startsWith('devtools://')) {
            console.error(`[renderer:${line}] ${message} (${sourceId})`);
        }
    });

    if (isDev) {
        await window.loadURL(process.env.VITE_DEV_SERVER_URL!);
        return;
    }

    await window.loadFile(path.resolve(__dirname, '../dist/index.html'));
};

app.whenReady().then(() => {
    // IPC stays intentionally small: open, save, and explicit file reads cover
    // the renderer's current desktop needs without exposing broad filesystem APIs.
    ipcMain.handle('dialog:open-pdf', async () => {
        const result = await dialog.showOpenDialog({
            title: 'Open PDF',
            properties: ['openFile'],
            filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
        });

        if (result.canceled || result.filePaths.length === 0) {
            return null;
        }

        const filePath = result.filePaths[0];
        const data = await fs.readFile(filePath);
        return {
            filePath,
            fileName: path.basename(filePath),
            buffer: data
        };
    });

    ipcMain.handle('dialog:save-pdf', async (_event, suggestedName: string, bytes: Uint8Array) => {
        const result = await dialog.showSaveDialog({
            title: 'Save modified PDF',
            defaultPath: suggestedName,
            filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
        });

        if (result.canceled || !result.filePath) {
            return null;
        }

        await fs.writeFile(result.filePath, Buffer.from(bytes));
        return result.filePath;
    });

    ipcMain.handle('fs:read-pdf', async (_event, filePath: string) => {
        const data = await fs.readFile(filePath);
        return {
            filePath,
            fileName: path.basename(filePath),
            buffer: data
        };
    });

    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            void createWindow();
        }
    });
});

process.on('uncaughtException', (error) => {
    console.error('Main process uncaught exception:', error);
});

process.on('unhandledRejection', (reason) => {
    console.error('Main process unhandled rejection:', reason);
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});