import { PDFDocument, degrees } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { InsertPageRange, PdfDocumentModel, PdfMetadata, PdfPageModel } from '../types/pdf';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

// Cache parsed PDF.js documents by byte buffer so repeated thumbnail and preview
// renders do not create a fresh PDF.js document for every visible page.
const pdfDocumentCache = new WeakMap<Uint8Array, Promise<pdfjsLib.PDFDocumentProxy>>();

const getPdfJsDocument = (bytes: Uint8Array) => {
    let cached = pdfDocumentCache.get(bytes);
    if (!cached) {
        cached = pdfjsLib.getDocument({ data: bytes.slice() }).promise;
        pdfDocumentCache.set(bytes, cached);
    }

    return cached;
};

export const parsePageRange = (value: string, maxPages: number): InsertPageRange | null => {
    const trimmed = value.trim();
    if (!trimmed) {
        return null;
    }

    const match = trimmed.match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (!match) {
        return null;
    }

    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (Number.isNaN(start) || Number.isNaN(end) || start < 1 || end < start || end > maxPages) {
        return null;
    }

    return { start, end };
};

const formatKeywords = (value: ReturnType<PDFDocument['getKeywords']>) => {
    if (Array.isArray(value)) {
        return value.join(', ');
    }

    return typeof value === 'string' ? value : '';
};

const readMetadata = async (pdfDoc: PDFDocument): Promise<PdfMetadata> => ({
    title: pdfDoc.getTitle() ?? '',
    author: pdfDoc.getAuthor() ?? '',
    creator: pdfDoc.getCreator() ?? '',
    producer: pdfDoc.getProducer() ?? '',
    subject: pdfDoc.getSubject() ?? '',
    keywords: formatKeywords(pdfDoc.getKeywords()),
    pageCount: pdfDoc.getPageCount()
});

export const loadPdfModel = async (fileName: string, filePath: string, bytes: Uint8Array): Promise<PdfDocumentModel> => {
    const pdfDoc = await PDFDocument.load(bytes);
    const metadata = await readMetadata(pdfDoc);
    // originalIndex points back to the source page used for rendering/export.
    // The current array order is the working order shown in the UI.
    const pages = pdfDoc.getPages().map((page, index) => ({
        id: crypto.randomUUID(),
        originalIndex: index,
        rotation: page.getRotation().angle,
        width: page.getWidth(),
        height: page.getHeight()
    } satisfies PdfPageModel));

    return {
        fileName,
        filePath,
        bytes,
        metadata,
        pages
    };
};

export const renderPdfThumbnail = async (
    bytes: Uint8Array,
    pageNumber: number,
    scale: number
): Promise<string> => {
    const pdf = await getPdfJsDocument(bytes);
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    if (!context) {
        throw new Error('Canvas rendering is unavailable.');
    }

    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: context, canvas, viewport }).promise;
    const image = canvas.toDataURL('image/png');
    // Clearing the canvas helps the browser reclaim memory after large preview
    // renders instead of holding onto oversized backing buffers.
    canvas.width = 0;
    canvas.height = 0;
    return image;
};

export const reorderPages = (pages: PdfPageModel[], activeId: string, overId: string) => {
    const oldIndex = pages.findIndex((page) => page.id === activeId);
    const newIndex = pages.findIndex((page) => page.id === overId);

    if (oldIndex < 0 || newIndex < 0) {
        return pages;
    }

    const next = [...pages];
    const [moved] = next.splice(oldIndex, 1);
    next.splice(newIndex, 0, moved);
    return next;
};

export const rotatePages = (pages: PdfPageModel[], ids: Set<string>, delta: number) => (
    pages.map((page) => ids.has(page.id) ? { ...page, rotation: (page.rotation + delta + 360) % 360 } : page)
);

export const removePages = (pages: PdfPageModel[], ids: Set<string>) => pages.filter((page) => !ids.has(page.id));

export const exportSelectedPages = async (sourceBytes: Uint8Array, pages: PdfPageModel[], ids: Set<string>) => {
    const source = await PDFDocument.load(sourceBytes);
    const target = await PDFDocument.create();
    const selected = pages.filter((page) => ids.has(page.id));

    for (const page of selected) {
        const [copied] = await target.copyPages(source, [page.originalIndex]);
        copied.setRotation(degrees(page.rotation));
        target.addPage(copied);
    }

    return target.save();
};

export const buildOutputPdf = async (sourceBytes: Uint8Array, pages: PdfPageModel[]) => {
    const source = await PDFDocument.load(sourceBytes);
    const target = await PDFDocument.create();

    // The exported PDF is rebuilt from scratch from the working model so page
    // order and rotation remain deterministic regardless of the source file.
    for (const page of pages) {
        const [copied] = await target.copyPages(source, [page.originalIndex]);
        copied.setRotation(degrees(page.rotation));
        target.addPage(copied);
    }

    return target.save();
};

export const insertPagesFromPdf = async (
    currentBytes: Uint8Array,
    currentPages: PdfPageModel[],
    insertBytes: Uint8Array,
    range: InsertPageRange,
    position: number
) => {
    const insertDoc = await PDFDocument.load(insertBytes);
    const insertModels = insertDoc.getPages().slice(range.start - 1, range.end).map((page, index) => ({
        id: crypto.randomUUID(),
        originalIndex: currentPages.length + index,
        rotation: page.getRotation().angle,
        width: page.getWidth(),
        height: page.getHeight()
    } satisfies PdfPageModel));

    const currentDoc = await PDFDocument.load(currentBytes);
    const nextPages = [...currentPages];
    nextPages.splice(position, 0, ...insertModels);

    const finalDoc = await PDFDocument.create();
    const currentCopies = await finalDoc.copyPages(currentDoc, currentPages.map((page) => page.originalIndex));
    const insertCopies = await finalDoc.copyPages(insertDoc, Array.from({ length: range.end - range.start + 1 }, (_, index) => range.start - 1 + index));

    let currentCursor = 0;
    let insertCursor = 0;
    for (const page of nextPages) {
        if (page.originalIndex >= currentPages.length) {
            const inserted = insertCopies[insertCursor++];
            inserted.setRotation(degrees(page.rotation));
            finalDoc.addPage(inserted);
        } else {
            const current = currentCopies[currentCursor++];
            current.setRotation(degrees(page.rotation));
            finalDoc.addPage(current);
        }
    }

    const mergedBytes = await finalDoc.save();
    const normalized = await PDFDocument.load(mergedBytes);
    const normalizedPages = normalized.getPages().map((page, index) => ({
        id: nextPages[index]?.id ?? crypto.randomUUID(),
        originalIndex: index,
        rotation: page.getRotation().angle,
        width: page.getWidth(),
        height: page.getHeight()
    } satisfies PdfPageModel));

    return {
        bytes: mergedBytes,
        pages: normalizedPages,
        metadata: await readMetadata(normalized)
    };
};