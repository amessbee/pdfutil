import { app, BrowserWindow, dialog, ipcMain, nativeTheme } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

const createWindow = async () => {
    const window = new BrowserWindow({
        width: 1520,
        height: 980,
        minWidth: 1200,
        minHeight: 760,
        titleBarStyle: 'hiddenInset',
        backgroundColor: nativeTheme.shouldUseDarkColors ? '#0d1117' : '#f5f7fb',
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    window.once('ready-to-show', () => {
        window.show();
        window.focus();
    });

    if (isDev) {
        await window.loadURL(process.env.VITE_DEV_SERVER_URL!);
        window.webContents.openDevTools({ mode: 'detach' });
        return;
    }

    await window.loadFile(path.resolve(__dirname, '../dist/index.html'));
};

app.whenReady().then(() => {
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

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});