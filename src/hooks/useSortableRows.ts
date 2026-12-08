import React, { useRef, useState } from "react";

/** Pointer travel (px) before a press on a row becomes a drag rather than a
 *  click. Small, so the lift feels immediate, but enough that a jittery click
 *  still toggles the row. */
const DRAG_THRESHOLD_PX = 4;

interface SortDrag {
  /** Index of the lifted row and where it currently would land. */
  from: number;
  to: number;
  /** Pointer travel since the lift, applied to the lifted row. */
  dy: number;
  /** Row rects captured at lift time (positions in the un-dragged layout),
   *  used to find `to` from the pointer's y. */
  rects: DOMRect[];
}

/**
 * Press-and-move reordering for a column of clickable rows - the Info
 * widget's fields, say. Every child of `listRef` is a row. While a row is
 * lifted the others slide via transform to open its landing slot, so the DOM
 * order never changes mid-drag and only the drop calls `onReorder`, with the
 * full key list in its new order. Alt+Arrow moves a focused row by one.
 */
export const useSortableRows = (
  listRef: React.RefObject<HTMLElement | null>,
  keys: string[],
  onReorder: (keys: string[]) => void,
  /** Called once when a press turns into a drag. */
  onLift?: () => void,
) => {
  const [drag, setDragState] = useState<SortDrag | null>(null);
  // Mirror of `drag` for the pointer handlers: pointermove updates are
  // continuous-priority and may not have re-rendered by the time the discrete
  // pointerup arrives, so the drop reads the ref, not the closure.
  const dragRef = useRef<SortDrag | null>(null);
  const setDrag = (next: SortDrag | null) => {
    dragRef.current = next;
    setDragState(next);
  };
  // Press state before the threshold is crossed - not yet a drag, so a
  // release here is an ordinary click.
  const press = useRef<{
    index: number;
    startY: number;
    pointerId: number;
    dragging: boolean;
  } | null>(null);
  // Set the moment a drag lifts, so the click that fires on release (Chrome
  // dispatches click after pointerup on the same element) does not also
  // toggle the row.
  const suppressClick = useRef(false);

  const move = (from: number, to: number) => {
    const next = [...keys];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onReorder(next);
  };

  const rowRects = (): DOMRect[] =>
    Array.from(listRef.current?.children ?? []).map((el) =>
      (el as HTMLElement).getBoundingClientRect(),
    );

  const onPointerDown = (index: number) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    // A press whose release never produced a click (pointer let go
    // off-window) would otherwise leave the flag armed for the next genuine
    // click on any row.
    suppressClick.current = false;
    press.current = {
      index,
      startY: e.clientY,
      pointerId: e.pointerId,
      dragging: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || p.pointerId !== e.pointerId) return;
    const dy = e.clientY - p.startY;
    if (!p.dragging) {
      if (Math.abs(dy) < DRAG_THRESHOLD_PX) return;
      p.dragging = true;
      suppressClick.current = true;
      onLift?.();
    }
    const rects = dragRef.current?.rects ?? rowRects();
    // The slot whose midpoint the lifted row's centre has passed.
    const lifted = rects[p.index];
    const centre = lifted.top + lifted.height / 2 + dy;
    let to = p.index;
    if (dy < 0) {
      while (to > 0 && centre < rects[to - 1].top + rects[to - 1].height / 2)
        to--;
    } else {
      while (
        to < rects.length - 1 &&
        centre > rects[to + 1].top + rects[to + 1].height / 2
      )
        to++;
    }
    setDrag({ from: p.index, to, dy, rects });
  };

  const finish = (commit: boolean) => {
    const p = press.current;
    const d = dragRef.current;
    press.current = null;
    if (p?.dragging && d && commit && d.to !== d.from) move(d.from, d.to);
    setDrag(null);
  };

  const onKeyDown = (index: number) => (e: React.KeyboardEvent) => {
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const to = index + (e.key === "ArrowUp" ? -1 : 1);
    if (to < 0 || to >= keys.length) return;
    move(index, to);
    // The row keeps focus as it moves: React reuses its element by key.
  };

  /** Props for row `index`. */
  const rowProps = (index: number) => {
    // Neighbours slide one slot to open the drop position; the lifted row
    // rides the pointer.
    let transform: string | undefined;
    if (drag) {
      const gap = drag.rects[drag.from].height + 1;
      if (index === drag.from) transform = `translateY(${drag.dy}px)`;
      else if (drag.from < drag.to && index > drag.from && index <= drag.to)
        transform = `translateY(${-gap}px)`;
      else if (drag.from > drag.to && index >= drag.to && index < drag.from)
        transform = `translateY(${gap}px)`;
    }
    return {
      style: transform ? { transform } : undefined,
      onPointerDown: onPointerDown(index),
      onPointerMove,
      onPointerUp: () => finish(true),
      onPointerCancel: () => finish(false),
      onKeyDown: onKeyDown(index),
    };
  };

  /** True (once) when the click now arriving ended a drag and should not
   *  toggle the row. */
  const clickEndsDrag = (): boolean => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    return true;
  };

  return {
    sorting: drag !== null,
    liftedIndex: drag?.from ?? -1,
    rowProps,
    clickEndsDrag,
  };
};
