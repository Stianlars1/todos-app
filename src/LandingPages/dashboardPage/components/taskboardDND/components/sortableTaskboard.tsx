import {
  SortableContext,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { ReactElement } from "react";

export const SortableTaskboard = ({
  items,
  children,
}: {
  items: string[];
  children: ReactElement;
}) => {
  return (
    <SortableContext strategy={horizontalListSortingStrategy} items={items}>
      <div className="taskboard" style={{ display: "flex", gap: "2rem" }}>
        {children}
      </div>
    </SortableContext>
  );
};
