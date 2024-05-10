// components/SortableSortableColumn.tsx
"use client";
import { TodoDTO } from "@/types/types";
import { UniqueIdentifier } from "@dnd-kit/core";
import {
  AnimateLayoutChanges,
  defaultAnimateLayoutChanges,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import React from "react";
import { SortableList } from "./sortableList";

interface SortableSortableColumnProps {
  category: UniqueIdentifier;
  todos: TodoDTO[];
}

const animateLayoutChanges: AnimateLayoutChanges = (args) =>
  args.isSorting || args.wasDragging ? defaultAnimateLayoutChanges(args) : true;

export const SortableColumn: React.FC<SortableSortableColumnProps> = ({
  category,
  todos,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: category, animateLayoutChanges });

  const identifier = status;

  const handleDragEnd = (event: any) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      // Handle reordering of categories or todos based on context
    }
  };

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    background: "#dadada",

    flex: "1",
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <h2>{category}</h2>
      <SortableList items={todos} handleDragEnd={handleDragEnd} />
    </div>
  );
};
