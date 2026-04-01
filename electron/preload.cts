const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('pdfDesktop', {
    openPdf: () => ipcRenderer.invoke('dialog:open-pdf'),
    getPathForFile: (file: File) => webUtils.getPathForFile(file),
    readPdf: (filePath: string) => ipcRenderer.invoke('fs:read-pdf', filePath),
    savePdf: (suggestedName: string, bytes: Uint8Array) => ipcRenderer.invoke('dialog:save-pdf', suggestedName, bytes)
});