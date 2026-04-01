export type ThemeMode = 'dark' | 'light';

export interface PdfMetadata {
    title: string;
    author: string;
    creator: string;
    producer: string;
    subject: string;
    keywords: string;
    pageCount: number;
}

export interface PdfPageModel {
    id: string;
    originalIndex: number;
    rotation: number;
    width: number;
    height: number;
}

export interface PdfDocumentModel {
    fileName: string;
    filePath: string;
    bytes: Uint8Array;
    metadata: PdfMetadata;
    pages: PdfPageModel[];
}

export interface HistoryEntry {
    pages: PdfPageModel[];
}

export interface InsertPageRange {
    start: number;
    end: number;
}

export interface StatusMessage {
    kind: 'idle' | 'loading' | 'success' | 'error';
    message: string;
}