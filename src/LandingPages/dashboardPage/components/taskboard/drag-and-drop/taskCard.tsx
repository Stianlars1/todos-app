// src/components/TaskCard/TaskCard.tsx
import { TodoDTO } from "@/types/types";
import React from "react";
import { useDrag, useDrop } from "react-dnd";
import { DragItem } from "../types";

interface TaskCardProps {
  task: TodoDTO;
  index: number;
  columnId: number;
  moveTask: (
    sourceColumnId: number,
    targetColumnId: number,
    dragIndex: number,
    hoverIndex: number,
    commit: boolean
  ) => void;
}

const TaskCard: React.FC<TaskCardProps> = ({
  task,
  index,
  columnId,
  moveTask,
}) => {
  const ref = React.useRef<HTMLDivElement>(null);

  const [, drop] = useDrop({
    accept: "card",
    hover(item: DragItem, monitor) {
      console.log("\n\n=== TaskCard HOVER ===");

      if (!monitor.isOver({ shallow: true })) {
        return;
      }
      const dragIndex = item.index;
      const hoverIndex = index;
      const sourceColumnId = item.columnId || 0;
      const targetColumnId = columnId;

      // Prepare for a move but do not commit it yet
      if (dragIndex !== hoverIndex || sourceColumnId !== targetColumnId) {
        console.log("");
        moveTask(sourceColumnId, targetColumnId, dragIndex, hoverIndex, false);
      }
    },
    drop(item: DragItem, monitor) {
      console.log("\n\n=== TaskCard DROP ===");
      if (monitor.didDrop()) return; // If the drop was handled deeper, do nothing

      // Now commit the move on drop
      const dragIndex = item.index;
      const hoverIndex = index;
      const sourceColumnId = item.columnId || 0;
      const targetColumnId = columnId;

      moveTask(sourceColumnId, targetColumnId, dragIndex, hoverIndex, true);
      console.log(
        `Drop confirmed for item ${item.id} at new index ${index} in column ${columnId}`
      );
    },
  });

  const [{ isDragging }, drag] = useDrag({
    type: "card",
    item: () => ({ type: "card", id: task.todoId, index, columnId }),
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
  });

  drag(drop(ref));

  const opacity = isDragging ? 0.5 : 1;
  return (
    <div
      ref={ref}
      style={{
        opacity,
        padding: "10px",
        border: "1px solid black",
        marginBottom: "8px",
        backgroundColor: "white",
      }}
    >
      <p>{task.title}</p>
      <p>{task.description}</p>
    </div>
  );
};

export default TaskCard;
