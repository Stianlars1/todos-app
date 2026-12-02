"use server";

import { revalidateTag } from "next/cache";
import { CacheKeys } from "@/app/lib/cache/keys";
import { customFetch, FetchState } from "@/utils/fetch/customFetch";
import { APPLICATION_JSON_V1, HTTP_REQUEST } from "@/utils/fetch/fetch";
import {
  API_DRAG_DROP_CATEGORIZED_UPDATE_ORDER,
  API_DRAG_DROP_TODOS_MOVE,
  API_DRAG_DROP_TODOS_SORT_INDEX,
  API_TODOS_URL,
} from "@/utils/urls";
import {
  MoveTaskProps,
  UpdateColumnOrderDTO,
  UpdateTaskSortIndexProps,
} from "./types";

const TODO_MUTATION_TAGS = [
  CacheKeys.CATEGORIZED_TODOS,
  CacheKeys.ALL_TODOS,
  CacheKeys.TODOS_TODAY,
  CacheKeys.ALL_TAGS,
  CacheKeys.TODOS_BY_TAGNAME,
  CacheKeys.ALL_TASKS_AND_TAGS_GROUPED,
] as const;

const revalidateTodoTags = () => {
  for (const tag of TODO_MUTATION_TAGS) revalidateTag(tag);
};

export const updateTaskSortIndex = async (
  updatedTask: UpdateTaskSortIndexProps,
) => {
  const response = await customFetch<FetchState<undefined>>({
    url: API_DRAG_DROP_TODOS_SORT_INDEX,
    options: {
      method: HTTP_REQUEST.PUT,
      body: JSON.stringify(updatedTask),
    },
    headers: APPLICATION_JSON_V1,
  });

  if (response.isSuccess) revalidateTodoTags();
  return response;
};

export const moveTask = async (movedTask: MoveTaskProps) => {
  const response = await customFetch<FetchState<undefined>>({
    url: API_DRAG_DROP_TODOS_MOVE,
    options: {
      method: HTTP_REQUEST.POST,
      body: JSON.stringify(movedTask),
    },
    headers: APPLICATION_JSON_V1,
  });

  if (response.isSuccess) revalidateTodoTags();
  return response;
};

export const deleteTask = async (todoId: number) => {
  const DELETE_URL = `${API_TODOS_URL}/${todoId}`;
  const response = await customFetch<FetchState<undefined>>({
    url: DELETE_URL,
    options: {
      method: HTTP_REQUEST.DELETE,
    },
    headers: APPLICATION_JSON_V1,
  });

  if (response.isSuccess) revalidateTodoTags();
  return response;
};

export const updateColumnDisplayOrder = async (
  columns: UpdateColumnOrderDTO[],
) => {
  const response = await customFetch<FetchState<undefined>>({
    url: API_DRAG_DROP_CATEGORIZED_UPDATE_ORDER,
    options: {
      method: HTTP_REQUEST.PUT,
      body: JSON.stringify(columns),
    },
    headers: APPLICATION_JSON_V1,
  });

  if (response.isSuccess) revalidateTodoTags();
  return response;
};
