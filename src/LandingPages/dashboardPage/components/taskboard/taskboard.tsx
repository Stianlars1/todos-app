"use client";
// src/components/TaskBoard/TaskBoard.tsx
import { CategorizedTodosDTO } from "@/types/todo/types";
import update from "immutability-helper";
import React from "react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { DraggableColumn } from "./drag-and-drop/draggableColumn";
import taskboard from "./taskboard.module.css";
interface TaskBoardProps {
  todos: CategorizedTodosDTO;
}

function TaskBoard({ todos }: TaskBoardProps) {
  const [columns, setColumns] = React.useState(
    Object.keys(todos).map((key, index) => ({
      id: index,
      title: key,
      tasks: todos[key as keyof CategorizedTodosDTO],
    }))
  );

  const moveColumn = (dragIndex: number, hoverIndex: number) => {
    const dragColumn = columns[dragIndex];
    setColumns(
      update(columns, {
        $splice: [
          [dragIndex, 1],
          [hoverIndex, 0, dragColumn],
        ],
      })
    );
  };

  //   const moveTask = (
  //     sourceColumnId: number,
  //     targetColumnId: number,
  //     dragIndex: number,
  //     hoverIndex: number
  //   ) => {
  //     const sourceColumn = columns.find((col) => col.id === sourceColumnId);
  //     const targetColumn = columns.find((col) => col.id === targetColumnId);
  //     const taskToMove = sourceColumn!.tasks[dragIndex];

  //     // Remove task from source column
  //     sourceColumn!.tasks.splice(dragIndex, 1);
  //     // Add task to target column
  //     targetColumn!.tasks.splice(hoverIndex, 0, taskToMove);

  //     setColumns([...columns]);
  //   };

  const moveTask = async (
    sourceColumnId: number,
    targetColumnId: number,
    dragIndex: number,
    hoverIndex: number,
    commit: boolean
  ) => {
    const updatedColumns = [...columns]; // Make a copy of the current state
    const sourceColumn = updatedColumns.find(
      (col) => col.id === sourceColumnId
    );
    const targetColumn = updatedColumns.find(
      (col) => col.id === targetColumnId
    );

    if (!sourceColumn || !targetColumn) return; // Safeguard check

    const taskToMove = sourceColumn.tasks[dragIndex];

    // Perform the visual update by manipulating the list, but not yet committing
    sourceColumn.tasks.splice(dragIndex, 1);
    targetColumn.tasks.splice(hoverIndex, 0, taskToMove);

    // Update the React state to reflect the change for the UI
    setColumns(updatedColumns);

    // Only commit the change to the backend if the drop is confirmed
    if (commit) {
      const updateData = targetColumn.tasks.map((task, idx) => ({
        todoId: task.todoId,
        newSortIndex: idx,
      }));

      console.log("\nCommitting the move to the backend", updateData);
      //   updateTodoSortIndexes(updateData)
      //     .then(() => {
      //       console.log("Sort indexes updated on backend");
      //     })
      //     .catch((error) => {
      //       console.error("Failed to update sort indexes", error);
      //     });
    }
  };

  return (
    <>
      <DndProvider backend={HTML5Backend}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-around",
            padding: "20px",
          }}
          className={taskboard.taskboard}
        >
          {columns &&
            columns.length > 0 &&
            columns.map((column, index) => (
              <DraggableColumn
                key={column.id}
                index={index}
                id={column.id}
                title={column.title}
                tasks={column.tasks}
                moveColumn={moveColumn}
                moveTask={moveTask}
              />
            ))}
        </div>
      </DndProvider>
    </>
  );
}

export default TaskBoard;
