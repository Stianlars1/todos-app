// components/SortableCategories.tsx
"use client";
import {
  DndContext,
  DragOverEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import React from "react";
import { CategorizedTodosDND } from "../types";
import { SortableColumn } from "./sortableColumn";
import { SortableTaskboard } from "./sortableTaskboard";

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

  const sortableTaskboardItems = Object.keys(categorizedTodos).map((key) =>
    key.toString()
  );

  const onDragStart = (event: DragOverEvent) => {
    console.log("Drag started", event);
  };

  return (
    <DndContext
      sensors={sensors}
      onDragStart={defaultAnnouncements.onDragStart}
      onDragCancel={defaultAnnouncements.onDragCancel}
      onDragEnd={defaultAnnouncements.onDragEnd}
      onDragOver={defaultAnnouncements.onDragOver}
    >
      <SortableTaskboard items={sortableTaskboardItems}>
        <>
          {Object.entries(categorizedTodos).map(([status, todos]) => (
            <SortableColumn key={status} category={status} todos={todos} />
          ))}
        </>
      </SortableTaskboard>
    </DndContext>
  );
};

const defaultAnnouncements = {
  onDragStart(event: DragOverEvent) {
    console.log(`\nevent .`, event);
    console.log(`Picked up draggable item ${event.active.id}.`);
  },
  onDragOver(event: DragOverEvent) {
    if (event.over?.id) {
      console.log(
        `Draggable item ${event.over?.id} was moved over droppable area ${event.over?.id}.`
      );
      return;
    }

    console.log(
      `Draggable item ${event.over?.id} is no longer over a droppable area.`
    );
  },
  onDragEnd(event: DragOverEvent) {
    if (event.over?.id) {
      console.log(
        `Draggable item ${event.over.id} was dropped over droppable area ${event.over.id}`
      );
      return;
    }

    console.log(`Draggable item ${event?.over?.id} was dropped.`);
  },
  onDragCancel(id: DragOverEvent) {
    console.log(`Dragging was cancelled. Draggable item ${id} was dropped.`);
  },
};
