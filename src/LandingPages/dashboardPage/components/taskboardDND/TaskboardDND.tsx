import { getCategorizedTodos } from "@/app/actions/todos/fetch";
import { Suspense } from "react";
import { SortableCategories } from "./components/sortableCategories";
import { CategorizedTodosDND_DTO } from "./types";

export const TaskboardDND = async () => {
  const {
    data: categorizedTodos,
    isError,
    error,
  } = await getCategorizedTodos<CategorizedTodosDND_DTO>();

  return (
    <>
      <Suspense fallback={<div>Loading...</div>}>
        {categorizedTodos?.data && (
          <SortableCategories categorizedTodos={categorizedTodos?.data} />
        )}
      </Suspense>
    </>
  );
};
