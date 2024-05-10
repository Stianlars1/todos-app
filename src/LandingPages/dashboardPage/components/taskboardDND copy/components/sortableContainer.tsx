// components/SortableContainer.tsx
"use client";
import { SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import React from "react";

interface SortableContainerProps {
  id: string;
  children: React.ReactNode;

  items: number[];
}

export const SortableContainer: React.FC<SortableContainerProps> = ({
  id,
  children,

  items,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <SortableContext items={items}>
      <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
        {children}
      </div>
    </SortableContext>
  );
};
