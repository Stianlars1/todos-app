// components/SortableItem.tsx
"use client";
import { TodoDTO } from "@/types/types";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface SortableItemProps {
  id: string;
  item: TodoDTO;
}

export const SortableItem: React.FC<SortableItemProps> = ({ id, item }) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <p>{item.title}</p>
    </div>
  );
};
