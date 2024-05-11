export type DragItemType = "column" | "card"; // Defining possible drag item types

export interface DragItem {
  index: number; // Position of the item within its current container
  id: number; // Unique identifier of the item, could be column id or task id
  columnId?: number; // Identifier for the column, important for tasks
  type: DragItemType; // Type of the item being dragged
}
