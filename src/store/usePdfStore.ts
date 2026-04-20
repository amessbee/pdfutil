import { create } from 'zustand';
import { buildOutputPdf, exportSelectedPages, insertPagesFromPdf, loadPdfModel, parsePageRange, removePages, reorderPages, rotatePages } from '../lib/pdf';
import type { HistoryEntry, PdfDocumentModel, PdfMetadata, PdfPageModel, StatusMessage, ThemeMode } from '../types/pdf';

interface OpenFilePayload {
    fileName: string;
    filePath: string;
    bytes: Uint8Array;
}

interface InsertPayload extends OpenFilePayload {
    pageMode: 'all' | 'range';
    rangeText?: string;
    position: number;
}

interface PdfStore {
    document: PdfDocumentModel | null;
    selectedPageIds: string[];
    anchorPageId: string | null;
    zoom: number;
    theme: ThemeMode;
    status: StatusMessage;
    history: HistoryEntry[];
    future: HistoryEntry[];
    isDraggingFile: boolean;
    fullPreviewPageId: string | null;
    setDraggingFile: (value: boolean) => void;
    setTheme: (theme: ThemeMode) => void;
    openDocument: (payload: OpenFilePayload) => Promise<void>;
    selectPage: (pageId: string, options?: { append?: boolean; range?: boolean }) => void;
    clearSelection: () => void;
    setZoom: (zoom: number) => void;
    reorderSelectedPages: (activeId: string, overId: string) => void;
    deleteSelectedPages: () => void;
    rotateSelectedPages: (delta: number) => void;
    insertFromPdf: (payload: InsertPayload) => Promise<void>;
    exportSelection: () => Promise<Uint8Array | null>;
    saveCurrentPdf: () => Promise<Uint8Array | null>;
    undo: () => void;
    redo: () => void;
    setStatus: (status: StatusMessage) => void;
    showPreview: (pageId: string | null) => void;
}

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 1.75;

// History snapshots are intentionally stored as full page arrays. The app is
// page-centric, so simple snapshot-based undo/redo is easier to reason about
// than maintaining inverse operations for reorder, rotate, delete, and insert.
const serializeHistory = (pages: PdfPageModel[]): HistoryEntry => ({
    pages: pages.map((page) => ({ ...page }))
});

const selectionToSet = (ids: string[]) => new Set(ids);

const successStatus = (message: string): StatusMessage => ({ kind: 'success', message });
const errorStatus = (message: string): StatusMessage => ({ kind: 'error', message });

export const usePdfStore = create<PdfStore>((set, get) => ({
    document: null,
    selectedPageIds: [],
    anchorPageId: null,
    zoom: 1,
    theme: 'dark',
    status: { kind: 'idle', message: 'Open a PDF to start editing.' },
    history: [],
    future: [],
    isDraggingFile: false,
    fullPreviewPageId: null,

    setDraggingFile: (value) => set({ isDraggingFile: value }),
    setTheme: (theme) => set({ theme }),

    // Opening a document resets transient editing state so the new file starts
    // with a clean selection and history timeline.
    openDocument: async ({ fileName, filePath, bytes }) => {
        set({ status: { kind: 'loading', message: 'Loading PDF document...' } });

        try {
            const document = await loadPdfModel(fileName, filePath, bytes);
            set({
                document,
                selectedPageIds: [],
                anchorPageId: null,
                history: [],
                future: [],
                status: successStatus(`Loaded ${document.metadata.pageCount} pages from ${fileName}.`)
            });
        } catch (error) {
            set({ status: errorStatus(error instanceof Error ? error.message : 'Failed to load PDF.') });
        }
    },

    // Selection supports single select, additive select, and shift-range select
    // because the thumbnail grid is the main editing surface.
    selectPage: (pageId, options) => {
        const { document, anchorPageId, selectedPageIds } = get();
        if (!document) {
            return;
        }

        if (options?.range && anchorPageId) {
            const from = document.pages.findIndex((page) => page.id === anchorPageId);
            const to = document.pages.findIndex((page) => page.id === pageId);
            if (from >= 0 && to >= 0) {
                const [start, end] = from <= to ? [from, to] : [to, from];
                const next = document.pages.slice(start, end + 1).map((page) => page.id);
                set({ selectedPageIds: Array.from(new Set([...selectedPageIds, ...next])) });
            }
            return;
        }

        if (options?.append) {
            const exists = selectedPageIds.includes(pageId);
            set({
                selectedPageIds: exists ? selectedPageIds.filter((id) => id !== pageId) : [...selectedPageIds, pageId],
                anchorPageId: pageId
            });
            return;
        }

        set({ selectedPageIds: [pageId], anchorPageId: pageId });
    },

    clearSelection: () => set({ selectedPageIds: [], anchorPageId: null }),
    setZoom: (zoom) => set({ zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom)) }),

    // Reordering only changes the working page model. The actual PDF bytes are
    // rebuilt later during save/export from the current page order and rotation.
    reorderSelectedPages: (activeId, overId) => {
        const { document } = get();
        if (!document || activeId === overId) {
            return;
        }

        set((state) => ({
            history: [...state.history, serializeHistory(state.document!.pages)],
            future: [],
            document: {
                ...state.document!,
                pages: reorderPages(state.document!.pages, activeId, overId)
            },
            status: successStatus('Pages reordered.')
        }));
    },

    deleteSelectedPages: () => {
        const { document, selectedPageIds } = get();
        if (!document || selectedPageIds.length === 0 || selectedPageIds.length === document.pages.length) {
            return;
        }

        const ids = selectionToSet(selectedPageIds);
        set((state) => ({
            history: [...state.history, serializeHistory(state.document!.pages)],
            future: [],
            document: {
                ...state.document!,
                pages: removePages(state.document!.pages, ids)
            },
            selectedPageIds: [],
            anchorPageId: null,
            status: successStatus(`Deleted ${selectedPageIds.length} page${selectedPageIds.length === 1 ? '' : 's'}.`)
        }));
    },

    rotateSelectedPages: (delta) => {
        const { document, selectedPageIds } = get();
        if (!document || selectedPageIds.length === 0) {
            return;
        }

        const ids = selectionToSet(selectedPageIds);
        set((state) => ({
            history: [...state.history, serializeHistory(state.document!.pages)],
            future: [],
            document: {
                ...state.document!,
                pages: rotatePages(state.document!.pages, ids, delta)
            },
            status: successStatus('Applied page rotation.')
        }));
    },

    // Insert imports a range from another PDF, rebuilds the combined document,
    // and then normalizes page indices so later export operations stay correct.
    insertFromPdf: async ({ fileName, filePath, bytes, pageMode, rangeText, position }) => {
        const { document } = get();
        if (!document) {
            return;
        }

        const insertModel = await loadPdfModel(fileName, filePath, bytes);
        const range = pageMode === 'all'
            ? { start: 1, end: insertModel.pages.length }
            : parsePageRange(rangeText ?? '', insertModel.pages.length);
        if (!range || insertModel.pages.length === 0) {
            set({ status: errorStatus('The page range is invalid.') });
            return;
        }

        set({ status: { kind: 'loading', message: 'Inserting pages from the secondary PDF...' } });

        try {
            const next = await insertPagesFromPdf(document.bytes, document.pages, bytes, range, position);
            set((state) => ({
                history: [...state.history, serializeHistory(state.document!.pages)],
                future: [],
                document: {
                    ...state.document!,
                    bytes: next.bytes,
                    metadata: next.metadata as PdfMetadata,
                    pages: next.pages
                },
                status: successStatus(
                    pageMode === 'all'
                        ? `Added all ${insertModel.pages.length} pages from ${fileName}.`
                        : `Inserted pages ${range.start}-${range.end} from ${fileName}.`
                )
            }));
        } catch (error) {
            set({ status: errorStatus(error instanceof Error ? error.message : 'Failed to insert pages.') });
        }
    },

    exportSelection: async () => {
        const { document, selectedPageIds } = get();
        if (!document || selectedPageIds.length === 0) {
            return null;
        }

        try {
            const bytes = await exportSelectedPages(document.bytes, document.pages, selectionToSet(selectedPageIds));
            set({ status: successStatus('Extracted selected pages into a new PDF.') });
            return bytes;
        } catch (error) {
            set({ status: errorStatus(error instanceof Error ? error.message : 'Failed to extract pages.') });
            return null;
        }
    },

    saveCurrentPdf: async () => {
        const { document } = get();
        if (!document) {
            return null;
        }

        try {
            const bytes = await buildOutputPdf(document.bytes, document.pages);
            set({ status: successStatus('Prepared PDF for export.') });
            return bytes;
        } catch (error) {
            set({ status: errorStatus(error instanceof Error ? error.message : 'Failed to build output PDF.') });
            return null;
        }
    },

    undo: () => {
        const { document, history, future } = get();
        if (!document || history.length === 0) {
            return;
        }

        const previous = history[history.length - 1];
        set({
            history: history.slice(0, -1),
            future: [serializeHistory(document.pages), ...future],
            document: {
                ...document,
                pages: previous.pages.map((page) => ({ ...page }))
            },
            selectedPageIds: [],
            anchorPageId: null,
            status: successStatus('Reverted the last page edit.')
        });
    },

    redo: () => {
        const { document, future, history } = get();
        if (!document || future.length === 0) {
            return;
        }

        const next = future[0];
        set({
            history: [...history, serializeHistory(document.pages)],
            future: future.slice(1),
            document: {
                ...document,
                pages: next.pages.map((page) => ({ ...page }))
            },
            selectedPageIds: [],
            anchorPageId: null,
            status: successStatus('Reapplied the reverted page edit.')
        });
    },

    setStatus: (status) => set({ status }),
    showPreview: (pageId) => set({ fullPreviewPageId: pageId })
}));