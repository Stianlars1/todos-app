import { StatusCode } from "@/types/types";

// Scrolls the column at `offset` from the currently-visible `columnInViewIndex`
// into view; used by the mobile pagination arrows. Returns false when the
// requested direction would fall off the ends.
export const paginateColumnIntoView = (
  columns: StatusCode[],
  columnInViewIndex: number,
  direction: "left" | "right",
): boolean => {
  const currentIndex = columnInViewIndex - 1;
  const targetIndex = direction === "left" ? currentIndex - 1 : currentIndex + 1;
  if (targetIndex < 0 || targetIndex >= columns.length) return false;

  document.getElementById(columns[targetIndex])?.scrollIntoView({
    behavior: "smooth",
    block: "start",
    inline: "nearest",
  });
  return true;
};

// Centers an element in the viewport without smooth scrolling — used during
// drag operations where transitions would lag the pointer.
export const scrollElementImmediate = (id: string) => {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollTo({ behavior: "auto", left: el.offsetLeft });
  });
};
