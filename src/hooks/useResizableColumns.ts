import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "silverserve-column-widths";
const MIN_PERCENT = 20;
const MAX_PERCENT = 60;

interface SavedWidths {
  left: number;
  right: number;
}

function loadWidths(): SavedWidths {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedWidths>;
      if (
        typeof parsed.left === "number" &&
        typeof parsed.right === "number" &&
        parsed.left >= MIN_PERCENT &&
        parsed.right >= MIN_PERCENT &&
        parsed.left <= MAX_PERCENT &&
        parsed.right <= MAX_PERCENT
      ) {
        return { left: parsed.left, right: parsed.right };
      }
    }
  } catch {
    /* ignore */
  }
  return { left: 35, right: 30 };
}

function clamp(val: number): number {
  return Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, val));
}

export function useResizableColumns() {
  const [widths, setWidths] = useState<SavedWidths>({ left: 35, right: 30 });
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<"left" | "right" | null>(null);

  useEffect(() => {
    setWidths(loadWidths());
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(widths));
    } catch {
      /* ignore */
    }
  }, [widths]);

  const onPointerMove = useCallback((e: PointerEvent) => {
    const container = containerRef.current;
    const which = draggingRef.current;
    if (!container || !which) return;

    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = (x / rect.width) * 100;

    if (which === "left") {
      const center = 100 - widths.right;
      const newLeft = clamp(pct);
      const newRight = clamp(100 - newLeft - (100 - center));
      // keep middle at least MIN_PERCENT
      const middle = 100 - newLeft - widths.right;
      if (middle >= MIN_PERCENT) {
        setWidths({ left: newLeft, right: widths.right });
      } else {
        setWidths({ left: 100 - widths.right - MIN_PERCENT, right: widths.right });
      }
    } else {
      const left = widths.left;
      const newRight = clamp(100 - pct);
      const middle = 100 - left - newRight;
      if (middle >= MIN_PERCENT) {
        setWidths({ left, right: newRight });
      } else {
        setWidths({ left, right: 100 - left - MIN_PERCENT });
      }
    }
  }, [widths]);

  const onPointerUp = useCallback(() => {
    draggingRef.current = null;
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
  }, []);

  useEffect(() => {
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [onPointerMove, onPointerUp]);

  const startDrag = (which: "left" | "right") => (e: React.PointerEvent) => {
    e.preventDefault();
    draggingRef.current = which;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  };

  const middleWidth = 100 - widths.left - widths.right;

  return {
    containerRef,
    leftWidth: widths.left,
    middleWidth,
    rightWidth: widths.right,
    startDragLeft: startDrag("left"),
    startDragRight: startDrag("right"),
    isReady: middleWidth >= MIN_PERCENT,
  };
}
