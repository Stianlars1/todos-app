// components/SortableCategories.tsx
"use client";
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import React from "react";
import { CategorizedTodosDND } from "../types";
import { SortableContainer } from "./sortableContainer";
import { SortableList } from "./sortableList";

interface SortableCategoriesProps {
  categorizedTodos: CategorizedTodosDND;
}

export const SortableCategories: React.FC<SortableCategoriesProps> = ({
  categorizedTodos,
}) => {
  const sensors = useSensors(useSensor(MouseSensor), useSensor(TouchSensor));

  const handleDragEnd = (event: any) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      // Handle reordering of categories or todos based on context
    }
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      {Object.entries(categorizedTodos).map(([status, todos]) => (
        <SortableContainer
          key={status}
          id={status}
          items={todos.map((todo) => todo.todoId)}
        >
          <h2>{status}</h2>
          <SortableList items={todos} handleDragEnd={handleDragEnd} />
        </SortableContainer>
      ))}
    </DndContext>
  );
};
