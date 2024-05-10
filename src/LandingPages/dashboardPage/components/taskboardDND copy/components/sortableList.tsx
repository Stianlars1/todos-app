// components/SortableList.tsx
"use client";
import { TodoDTO } from "@/types/types";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import React from "react";
import { SortableItem } from "./sortableItem";

interface SortableListProps {
  items: TodoDTO[];
  handleDragEnd: (event: any) => void;
}

export const SortableList: React.FC<SortableListProps> = ({
  items,
  handleDragEnd,
}) => {
  return (
    <SortableContext
      items={items.map((item) => item.todoId.toString())}
      strategy={verticalListSortingStrategy}
    >
      {items.map((item) => (
        <SortableItem
          key={item.todoId}
          id={item.todoId.toString()}
          item={item}
        />
      ))}
    </SortableContext>
  );
};
