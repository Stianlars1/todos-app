"use client";
import { createTodo } from "@/app/actions/todos/fetch";
import { Priority, StatusId } from "@/app/actions/todos/types";
import { UserSettings } from "@/app/actions/user/types";
import { DashboardOnlyType } from "@/LandingPages/dashboardPage/components/dashboard/dashboardSwitch/switchUtils";
import { SelectStatus } from "@/components/ui/taskviewer/taskviewer/components/selectStatus";
import { TaskDashboard } from "@/components/ui/taskviewer/taskviewer/components/taskDashboard";
import { TaskPriority } from "@/components/ui/taskviewer/taskviewer/components/taskPriority";
import { useTranslations } from "next-intl";
import { ChangeEvent, useActionState, useState } from "react";
import { CustomForm } from "../form/components/customForm/customForm";
import {
  CustomInput,
  CustomInputLabel,
  CustomInputLabelWrapper,
} from "../form/components/customInput/customInput";
import { CustomTextArea } from "../form/components/customTextArea/customTextArea";
import { FormContentWrapper } from "../form/formContentWrapper";
import { Modal } from "../modal/modal";
import { TextEditor } from "../ui/richTextEditor/richTextEditor";
import { toast } from "../ui/toast/toast";
import { ConfirmCreateTaskButton } from "./components/createTaskButton";
import "./css/createTask.css";
import styles from "./css/dashboardSelect.module.css";

type CreateTaskProps = {
  userSettings: UserSettings;
  dashboards: DashboardOnlyType[] | null;
  onClose: () => void;
};

export const CreateTask = ({
  userSettings,
  dashboards,
  onClose,
}: CreateTaskProps) => {
  const [state, dispatch] = useActionState(createTodo, undefined);

  const [content, setContent] = useState<string>("");
  const [statusId, setStatusId] = useState<StatusId>(StatusId.CREATED);
  const [priority, setPriority] = useState<Priority>(Priority.MEDIUM);
  const [selectedDashboardIds, setSelectedDashboardIds] = useState<number[]>(
    userSettings?.activeDashboardId
      ? [userSettings.activeDashboardId]
      : (dashboards?.filter((d) => d.isDefault).map((d) => d.dashboardId) ??
        []),
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const dashboardText = useTranslations("TodayPage.taskViewer");
  const createText = useTranslations("Create-task");
  const toastText = useTranslations("Toasts");

  const markDirty = () => setHasUnsavedChanges(true);

  const handleStatusChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setStatusId(Number(e.target.value) as StatusId);
    markDirty();
  };

  const handlePriorityChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setPriority(e.target.value as Priority);
    markDirty();
  };

  const handleDashboardChange = (ids: number[]) => {
    setSelectedDashboardIds(ids);
    markDirty();
  };

  if (state && "isSuccess" in state && state.isSuccess) {
    toast.success(toastText("TASK_CREATED"), "bottomRight");
    onClose?.();
  }

  if (state && "isError" in state && state.isError) {
    toast.error(
      state.error ? state.error : "An error occured creating the task",
      "bottomRight",
    );
  }

  return (
    <Modal onClose={onClose} hasUnsavedChanges={hasUnsavedChanges} closeButton>
      <CustomForm action={dispatch} className="create-task">
        <FormContentWrapper>
          <header className="create-task__header">
            <h1>{createText("header.title")}</h1>
            <p>{createText("header.description")}</p>
          </header>

          <CustomInputLabelWrapper>
            <CustomInputLabel htmlFor="title">
              {createText("form.title.label")}
            </CustomInputLabel>
            <CustomInput
              type="text"
              placeholder={createText("form.title.placeholder")}
              id="title"
              name="title"
              required
              onChange={markDirty}
            />
          </CustomInputLabelWrapper>

          <CustomInputLabelWrapper>
            <CustomInputLabel htmlFor="description">
              {createText("form.description.label")}
            </CustomInputLabel>
            <CustomTextArea
              placeholder={createText("form.description.placeholder")}
              width="100%"
              id="description"
              name="description"
              className="custom-text-area"
              onChange={markDirty}
            />
          </CustomInputLabelWrapper>

          <div className="selects">
            <SelectStatus value={statusId} onChange={handleStatusChange} />
            <TaskPriority value={priority} onChange={handlePriorityChange} />

            <CustomInputLabelWrapper>
              <CustomInputLabel htmlFor="dueDate">
                {createText("form.dueDate.label")}
              </CustomInputLabel>
              <CustomInput
                type="date"
                placeholder={createText("form.dueDate.placeholder")}
                id="dueDate"
                name="dueDate"
                onChange={markDirty}
              />
            </CustomInputLabelWrapper>

            <CustomInputLabelWrapper>
              <CustomInputLabel>
                {dashboardText("formDashboardSelect")}
              </CustomInputLabel>
              <p className={styles.dashboardSelectDescription}>
                {dashboardText("formDashboardSelectDescription")}
              </p>
              <TaskDashboard
                dashboards={dashboards}
                selectedIds={selectedDashboardIds}
                onChange={handleDashboardChange}
              />
            </CustomInputLabelWrapper>
          </div>

          <CustomInputLabelWrapper className={styles.contentWrapper}>
            <CustomInputLabel>
              {createText("form.content.label")}
            </CustomInputLabel>
            <TextEditor
              content={content}
              setContent={setContent}
              onChange={markDirty}
            />
            {content && (
              <input
                aria-hidden
                style={{ display: "none" }}
                value={content}
                type="text"
                id="content"
                name="content"
                readOnly
              />
            )}
          </CustomInputLabelWrapper>

          <CustomInputLabelWrapper>
            <CustomInputLabel htmlFor="tags">
              {createText("form.tags.label")}
            </CustomInputLabel>
            <CustomInput
              type="text"
              placeholder="Tags"
              id="tags"
              name="tags"
              onChange={markDirty}
            />
          </CustomInputLabelWrapper>
          <div className="create-task__footer">
            <ConfirmCreateTaskButton
              disabled={selectedDashboardIds.length === 0}
              loadingText={createText("submit.loadingTitle")}
            >
              {createText("submit.title")}
            </ConfirmCreateTaskButton>
          </div>
        </FormContentWrapper>
      </CustomForm>
    </Modal>
  );
};
