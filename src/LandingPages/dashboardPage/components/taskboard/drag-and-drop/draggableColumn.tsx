"use client";
// src/components/DraggableColumn/DraggableColumn.tsx
import { TodoDTO } from "@/types/types";
import React, { CSSProperties, useEffect } from "react";
import { useDrag, useDrop } from "react-dnd";
import { getEmptyImage } from "react-dnd-html5-backend";
import { DragItem } from "../types";
import TaskCard from "./taskCard";

interface DraggableColumnProps {
  id: number;
  title: string;
  tasks: TodoDTO[];
  index: number;
  moveColumn: (dragIndex: number, hoverIndex: number) => void;
  moveTask: (
    sourceColumnId: number,
    targetColumnId: number,
    dragIndex: number,
    hoverIndex: number,
    commit: boolean
  ) => void;
}

export const DraggableColumn: React.FC<DraggableColumnProps> = ({
  id,
  title,
  tasks,
  index,
  moveColumn,
  moveTask,
}) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const handleRef = React.useRef<HTMLDivElement>(null); // Ref for the drag handle

  const [{ isDragging }, drag, preview] = useDrag({
    type: "column",
    item: () => ({ type: "column", id, index }),
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
  });

  useEffect(() => {
    preview(getEmptyImage()); // Hide the default preview
    // Set the entire column as the drag preview
    preview(ref.current);
  }, [preview]);

  drag(handleRef); // Attach drag to the handle ref

  const [{ isOver }, drop] = useDrop({
    accept: ["column", "card"],
    hover(item: DragItem, monitor) {
      if (item.type === "column") {
        const dragIndex = item.index;
        const hoverIndex = index;

        if (dragIndex === hoverIndex) {
          return; // Do nothing if it's the same column
        }

        const hoverBoundingRect = ref.current!.getBoundingClientRect();
        const hoverMiddleX =
          (hoverBoundingRect.right - hoverBoundingRect.left) / 2;
        const clientOffset = monitor.getClientOffset();
        if (clientOffset === null) return;

        const hoverClientX = clientOffset.x - hoverBoundingRect.left;

        // Only perform the move when the mouse has crossed half of the items width
        if (
          (dragIndex < hoverIndex && hoverClientX > hoverMiddleX) ||
          (dragIndex > hoverIndex && hoverClientX < hoverMiddleX)
        ) {
          moveColumn(dragIndex, hoverIndex);
          item.index = hoverIndex; // Update the dragged item's index
        }
      }
    },
    drop(item: DragItem, monitor) {
      //   if (item.type === "card" && monitor.didDrop()) {
      //     return; // Avoid double handling if already processed by another drop target
      //   }

      if (item.type === "column") {
        // Optional: final confirmation that drop was processed
        if (!monitor.didDrop()) {
          moveColumn(item.index, index);
        }
      }

      //   else if (item.type === "card") {
      //     // Handle card drop, especially checking if the column is empty
      //     if (tasks.length === 0 && item.columnId) {
      //       moveTask(item.columnId, id, item.index, 0, true);
      //     }
      //   }
    },
    collect: (monitor) => ({
      isOver: monitor.isOver({ shallow: true }),
    }),
  });
  drop(ref);

  const style: CSSProperties = {
    opacity: isDragging ? 0.4 : 1,
    backgroundColor: isOver ? "lightblue" : "white",
    transition: "all 0.2s ease-in-out", // Smooth transition for transform and opacity
  };
  return (
    <div ref={ref} style={style}>
      <div ref={handleRef} style={{ cursor: "grab" }}>
        |||
      </div>{" "}
      {/* Drag handle */}
      <h3>{title}</h3>
      {tasks.length > 0 ? (
        tasks.map((task, idx) => (
          <TaskCard
            key={task.todoId}
            task={task}
            index={idx}
            columnId={id}
            moveTask={moveTask}
          />
        ))
      ) : (
        <p style={{ color: "grey", textAlign: "center" }}>Drop tasks here</p> // Placeholder text
      )}
    </div>
  );
};
