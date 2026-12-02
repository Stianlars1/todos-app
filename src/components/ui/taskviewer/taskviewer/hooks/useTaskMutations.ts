"use client";
import {
  markAsCompleted,
  moveToTrash,
} from "@/app/actions/todos/fetch";
import { useCallback, useState } from "react";

export type UpdateTaskState = {
  isUpdating: boolean;
  isError: boolean | undefined;
  isSuccess: boolean | undefined;
};

const idleUpdateState: UpdateTaskState = {
  isUpdating: false,
  isError: undefined,
  isSuccess: undefined,
};

export const useTaskMutations = (taskId: string | null) => {
  const [markCompletedState, setMarkCompletedState] =
    useState<UpdateTaskState>(idleUpdateState);

  const runMarkAsCompleted = useCallback(async () => {
    if (!taskId) return false;
    setMarkCompletedState({
      isUpdating: true,
      isError: undefined,
      isSuccess: undefined,
    });

    const response = await markAsCompleted(taskId);
    if (response.isError) {
      setMarkCompletedState({
        isUpdating: false,
        isError: true,
        isSuccess: false,
      });
      return false;
    }
    setMarkCompletedState({
      isUpdating: false,
      isError: false,
      isSuccess: true,
    });
    return true;
  }, [taskId]);

  const runMoveToTrash = useCallback(async () => {
    if (!taskId) return false;
    const response = await moveToTrash(taskId);
    return response.isSuccess === true;
  }, [taskId]);

  return {
    markCompletedState,
    markAsCompleted: runMarkAsCompleted,
    moveToTrash: runMoveToTrash,
  };
};
