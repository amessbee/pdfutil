/// <reference types="vite/client" />

interface DesktopPdfFile {
    filePath: string;
    fileName: string;
    buffer: Uint8Array;
}

interface Window {
    pdfDesktop: {
        openPdf: () => Promise<DesktopPdfFile | null>;
        getPathForFile: (file: File) => string;
        readPdf: (filePath: string) => Promise<DesktopPdfFile>;
        savePdf: (suggestedName: string, bytes: Uint8Array) => Promise<string | null>;
    };
}