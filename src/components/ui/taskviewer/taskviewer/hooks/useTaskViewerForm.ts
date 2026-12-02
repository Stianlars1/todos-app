"use client";
import { Priority, StatusId, UpdatedTodoDTO } from "@/app/actions/todos/types";
import { DashboardOnlyTypeDTO } from "@/LandingPages/dashboardPage/components/dashboard/dashboardSwitch/switchUtils";
import { TodoDTO } from "@/types/types";
import { arraysEqual, normalizeDate } from "@/utils/utils";
import {
  ChangeEvent,
  useCallback,
  useEffect,
  useState,
} from "react";

const initialFormState: UpdatedTodoDTO = {
  title: "",
  description: "",
  statusId: undefined,
  priority: undefined,
  tags: [],
  dueDate: undefined,
  content: undefined,
};

const mapDTOtoUpdatedTodoDTO = (taskDTO: TodoDTO): UpdatedTodoDTO => ({
  title: taskDTO?.title || "",
  description: taskDTO?.description || "",
  statusId: taskDTO?.status?.statusId ?? undefined,
  priority: (taskDTO?.priority?.toLocaleUpperCase() as Priority) ?? undefined,
  tags: taskDTO?.tags || [],
  dueDate: taskDTO?.dueDate ?? undefined,
  content: taskDTO?.content || "",
});

const getActiveDashboardIds = (
  taskDTO: TodoDTO,
  dashboards: DashboardOnlyTypeDTO[],
) =>
  dashboards
    .filter((d) => taskDTO.dashboardIds.includes(d.dashboardId))
    .map((d) => d.dashboardId);

const computeDirty = (
  next: UpdatedTodoDTO,
  taskDTO: TodoDTO | null | undefined,
) => {
  const titleChanged = next.title !== taskDTO?.title;
  const descriptionChanged = next.description !== taskDTO?.description;
  const statusChanged =
    (next.statusId ?? "").toString() !== taskDTO?.status.statusId.toString();
  const priorityChanged =
    (next.priority ?? "").toString().toLocaleUpperCase() !==
    (taskDTO?.priority ?? "").toString().toLocaleUpperCase();
  const dueDateChanged =
    (next.dueDate ?? undefined) !==
    (taskDTO?.dueDate ? normalizeDate(new Date(taskDTO.dueDate)) : undefined);
  const tagsChanged = !arraysEqual(
    (next.tags ?? []) as unknown[],
    (taskDTO?.tags ?? []) as unknown[],
  );
  return (
    titleChanged ||
    descriptionChanged ||
    statusChanged ||
    priorityChanged ||
    dueDateChanged ||
    tagsChanged
  );
};

export const useTaskViewerForm = (
  taskDTO: TodoDTO | null | undefined,
  dashboards: DashboardOnlyTypeDTO[] | null,
) => {
  const [state, setState] = useState<UpdatedTodoDTO>(initialFormState);
  const [content, setContent] = useState<string>(taskDTO?.content || "");
  const [contentClicked, setContentClicked] = useState(false);
  const [rawTagsInput, setRawTagsInput] = useState<string>("");
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [selectedDashboardIds, setSelectedDashboardIds] = useState<number[]>(
    taskDTO && dashboards ? getActiveDashboardIds(taskDTO, dashboards) : [],
  );

  // Sync local form fields when the fetched task or dashboards change.
  useEffect(() => {
    if (!taskDTO) return;
    setState(mapDTOtoUpdatedTodoDTO(taskDTO));
    setContent(taskDTO.content || "");
    setRawTagsInput(taskDTO?.tags?.join(", ") ?? "");
    if (dashboards) {
      setSelectedDashboardIds(getActiveDashboardIds(taskDTO, dashboards));
    }
  }, [taskDTO, dashboards]);

  const handleOnChange = useCallback(
    (
      e: ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => {
      const { name, value } = e.target;

      let next: UpdatedTodoDTO;
      if (name === "tags") {
        const newTags = value
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        next = { ...state, tags: newTags };
        setRawTagsInput(value);
      } else if (name === "statusId") {
        next = { ...state, statusId: Number(value) as StatusId };
      } else if (name === "priority") {
        next = { ...state, priority: (value as Priority) ?? undefined };
      } else if (name === "dueDate") {
        const valueDate = value ? normalizeDate(new Date(value)) : undefined;
        next = { ...state, dueDate: valueDate as Date | undefined };
      } else {
        next = { ...state, [name]: value };
      }
      setState(next);
      setHasUnsavedChanges(computeDirty(next, taskDTO));
    },
    [state, taskDTO],
  );

  const handleDashboardChange = useCallback(
    (ids: number[]) => {
      setSelectedDashboardIds(ids);
      if (taskDTO?.dashboardIds) {
        setHasUnsavedChanges(!arraysEqual(taskDTO.dashboardIds, ids));
      } else {
        setHasUnsavedChanges(true);
      }
    },
    [taskDTO],
  );

  const handleCancel = useCallback(() => {
    if (taskDTO) setState(mapDTOtoUpdatedTodoDTO(taskDTO));
    setHasUnsavedChanges(false);
  }, [taskDTO]);

  const handleTextEditorChange = useCallback(() => {
    setContentClicked(true);
    setHasUnsavedChanges(content !== taskDTO?.content);
  }, [content, taskDTO]);

  return {
    state,
    content,
    setContent,
    contentClicked,
    setContentClicked,
    rawTagsInput,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    selectedDashboardIds,
    handleOnChange,
    handleDashboardChange,
    handleCancel,
    handleTextEditorChange,
  };
};
