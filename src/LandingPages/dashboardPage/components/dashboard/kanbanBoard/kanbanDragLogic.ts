import { arrayMove } from "@dnd-kit/sortable";
import type { DragOverEvent } from "@dnd-kit/core/dist/types";
import { StatusCode, TodoDTO } from "@/types/types";
import { getStatusByCode } from "@/utils/utils";
import { TYPE_COLUMN, TYPE_TASK } from "./utils";

// Pure reorder helpers used by handleDragOver. Returning null means "no change" so
// the caller can skip the setState dispatch entirely (cheaper than returning a
// copy of the current state).

export const reorderColumnsOnDragOver = (
  columns: StatusCode[],
  event: DragOverEvent,
): StatusCode[] | null => {
  const { active, over } = event;
  if (!over || active.data.current?.type !== TYPE_COLUMN) return null;

  const activeColumnId = active.data.current.column as StatusCode;
  const overData = over.data.current;
  const targetColumnId =
    overData?.type === TYPE_TASK
      ? (overData.task as TodoDTO).status.statusCode
      : (over.id as StatusCode);

  if (activeColumnId === targetColumnId) return null;

  const activeIndex = columns.findIndex((col) => col === activeColumnId);
  const targetIndex = columns.findIndex((col) => col === targetColumnId);
  if (activeIndex === -1 || targetIndex === -1) return null;

  return arrayMove(columns, activeIndex, targetIndex);
};

export const reorderTasksOnDragOver = (
  tasks: TodoDTO[],
  event: DragOverEvent,
): TodoDTO[] | null => {
  const { active, over } = event;
  if (!over || active.data.current?.type !== TYPE_TASK) return null;

  const activeTask = active.data.current.task as TodoDTO;
  const overType = over.data.current?.type;

  if (overType === TYPE_COLUMN) {
    const targetColumnStatus = over.id as StatusCode;
    const activeIndex = tasks.findIndex((t) => t.todoId === activeTask.todoId);
    if (activeIndex === -1) return null;

    const next = [...tasks];
    next[activeIndex] = {
      ...tasks[activeIndex],
      status: getStatusByCode(targetColumnStatus),
    };
    return next;
  }

  if (overType === TYPE_TASK) {
    const overTask = over.data.current?.task as TodoDTO;
    const activeIndex = tasks.findIndex((t) => t.todoId === activeTask.todoId);
    const overIndex = tasks.findIndex((t) => t.todoId === overTask.todoId);
    if (activeIndex === -1 || overIndex === -1) return null;

    // Different column: replace status on the active task and splice to overIndex
    if (activeTask.status.statusCode !== overTask.status.statusCode) {
      const updated: TodoDTO = {
        ...tasks[activeIndex],
        status: getStatusByCode(overTask.status.statusCode),
      };
      const next = tasks.filter((t) => t.todoId !== activeTask.todoId);
      next.splice(overIndex, 0, updated);
      return next;
    }

    // Same column: pure reorder
    return arrayMove(tasks, activeIndex, overIndex);
  }

  return null;
};
