import { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { renderPdfThumbnail } from "../lib/pdf";
import type { PdfPageModel } from "../types/pdf";

interface ThumbnailGridProps {
  bytes: Uint8Array;
  pages: PdfPageModel[];
  selectedPageIds: string[];
  zoom: number;
  onSelect: (
    pageId: string,
    options?: { append?: boolean; range?: boolean },
  ) => void;
  onReorder: (activeId: string, overId: string) => void;
  onPreview: (pageId: string) => void;
}

function LazyThumb({
  bytes,
  page,
  pageNumber,
  zoom,
  selected,
  onSelect,
  onPreview,
}: {
  bytes: Uint8Array;
  page: PdfPageModel;
  pageNumber: number;
  zoom: number;
  selected: boolean;
  onSelect: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onPreview: () => void;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLButtonElement | null>(null);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: page.id });

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
        }
      },
      { rootMargin: "240px" },
    );

    const element = ref.current;
    if (element) {
      observer.observe(element);
    }

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) {
      return;
    }

    let cancelled = false;
    void renderPdfThumbnail(bytes, page.originalIndex + 1, zoom * 0.35).then(
      (dataUrl) => {
        if (!cancelled) {
          setSrc(dataUrl);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [bytes, page.originalIndex, visible, zoom]);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <button
      ref={(element) => {
        ref.current = element;
        setNodeRef(element);
      }}
      type="button"
      className={clsx("thumbnail-card", { selected, dragging: isDragging })}
      style={style}
      onClick={onSelect}
      onDoubleClick={onPreview}
      {...attributes}
      {...listeners}
    >
      <div className="thumbnail-page-number">{pageNumber}</div>
      <div
        className="thumbnail-image-shell"
        style={{ aspectRatio: `${page.width} / ${page.height}` }}
      >
        {src ? (
          <img
            src={src}
            alt={`Page ${pageNumber}`}
            style={{ transform: `rotate(${page.rotation}deg)` }}
          />
        ) : (
          <div className="thumbnail-skeleton" />
        )}
      </div>
    </button>
  );
}

export default function ThumbnailGrid({
  bytes,
  pages,
  selectedPageIds,
  zoom,
  onSelect,
  onReorder,
  onPreview,
}: ThumbnailGridProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const selectedLookup = useMemo(
    () => new Set(selectedPageIds),
    [selectedPageIds],
  );
  const cardWidth = Math.round(180 * zoom);

  const handleDragEnd = (event: DragEndEvent) => {
    if (!event.over || event.active.id === event.over.id) {
      return;
    }

    onReorder(String(event.active.id), String(event.over.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={pages.map((page) => page.id)}
        strategy={rectSortingStrategy}
      >
        <div
          className="thumbnail-grid"
          style={{
            gridTemplateColumns: `repeat(auto-fill, minmax(${cardWidth}px, 1fr))`,
          }}
        >
          {pages.map((page, index) => (
            <LazyThumb
              key={page.id}
              bytes={bytes}
              page={page}
              pageNumber={index + 1}
              zoom={zoom}
              selected={selectedLookup.has(page.id)}
              onSelect={(event) =>
                onSelect(page.id, {
                  append: event.metaKey || event.ctrlKey,
                  range: event.shiftKey,
                })
              }
              onPreview={() => onPreview(page.id)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
