"use client";
import { updateTodoForm } from "@/app/actions/todos/fetch";
import { StatusId } from "@/app/actions/todos/types";
import { UserSettings } from "@/app/actions/user/types";
import { CustomForm } from "@/components/form/components/customForm/customForm";
import {
  CustomInput,
  CustomInputLabel,
  CustomInputLabelWrapper,
} from "@/components/form/components/customInput/customInput";
import { CustomTextArea } from "@/components/form/components/customTextArea/customTextArea";
import { FormContentWrapper } from "@/components/form/formContentWrapper";
import { useFetchTask } from "@/components/todoModal/hooks/useFetchTask";
import { CloseIcon } from "@/components/ui/icons/icons";
import { TextEditor } from "@/components/ui/richTextEditor/richTextEditor";
import { SuspenseFallback } from "@/components/ui/suspenseFallback/suspenseFallback";
import { Tag } from "@/components/ui/tag/tags";
import { toast } from "@/components/ui/toast/toast";
import { DashboardOnlyTypeDTO } from "@/LandingPages/dashboardPage/components/dashboard/dashboardSwitch/switchUtils";
import { formatDate } from "@/utils/utils";
import { Button } from "@stianlarsen/react-ui-kit";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import {
  CSSProperties,
  memo,
  Suspense,
  useActionState,
  useCallback,
  useEffect,
} from "react";
import { SelectStatus } from "./components/selectStatus";
import { TaskDashboard } from "./components/taskDashboard";
import { TaskPriority } from "./components/taskPriority";
import { UpdateTaskButton } from "./components/updateTaskButton";
import styles from "./css/taskviewer.module.scss";
import { useTaskMutations } from "./hooks/useTaskMutations";
import { useTaskViewerAnimation } from "./hooks/useTaskViewerAnimation";
import { useTaskViewerForm } from "./hooks/useTaskViewerForm";

type TaskViewerProps = {
  taskId: string | null;
  userSettings: UserSettings;
  redirectUrl: string;
  dashboards: DashboardOnlyTypeDTO[] | null;
  onTaskLoaded?: () => void;
  onClose?: () => void;
};

const TaskViewerComponent = ({
  taskId,
  redirectUrl = "",
  dashboards,
  onTaskLoaded,
  onClose,
}: TaskViewerProps) => {
  const { task: taskDTO } = useFetchTask(taskId);
  const pathName = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const text = useTranslations("TodayPage.taskViewer");

  const [formActionState, dispatch] = useActionState(updateTodoForm, undefined);
  const {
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
  } = useTaskViewerForm(taskDTO, dashboards);

  const closeAndNavigate = useCallback(() => {
    if (onClose) onClose();
    else router.replace(`/${locale}/${pathName}`, undefined);
  }, [onClose, router, locale, pathName]);

  const { startAnimation, endAnimation, triggerClose } = useTaskViewerAnimation(
    {
      isTaskLoaded: !!taskDTO,
      onClose: closeAndNavigate,
    },
  );

  // Notify consumers after the task is fetched.
  useEffect(() => {
    if (taskDTO && onTaskLoaded) onTaskLoaded();
  }, [taskDTO, onTaskLoaded]);

  // Form success — server action owns cache invalidation; we only react to UI.
  useEffect(() => {
    if (!formActionState?.isSuccess) return;
    setHasUnsavedChanges(false);
    toast.success(text("taskUpdated"), "bottomRight");
    if (formActionState.data?.data.status.statusId === StatusId.COMPLETED) {
      triggerClose();
    }
  }, [
    formActionState?.isSuccess,
    formActionState?.data,
    triggerClose,
    setHasUnsavedChanges,
    text,
  ]);

  const { markCompletedState, markAsCompleted, moveToTrash } =
    useTaskMutations(taskId);

  const handleMarkAsCompleted = useCallback(async () => {
    const ok = await markAsCompleted();
    if (!ok) return;
    toast.success(text("markedAsCompleted"), "bottomRight");
    router.replace(`/${locale}/today`, undefined);
  }, [markAsCompleted, router, locale, text]);

  const handleMoveToTrash = useCallback(async () => {
    const ok = await moveToTrash();
    if (!ok) {
      toast.error(text("errorMovingToTrash"), "bottomRight");
      return;
    }
    toast.success(text("movedToTrash"), "bottomRight");
    router.replace(`/${locale}/${redirectUrl}`, undefined);
  }, [moveToTrash, router, locale, redirectUrl, text]);

  const handleClose = triggerClose;

  return (
    <Suspense fallback={<SuspenseFallback fixed={false} />}>
      <div
        suppressHydrationWarning
        className={`${styles.taskViewer} ${
          startAnimation ? styles.startAnimation : ""
        } ${endAnimation ? styles.endAnimation : ""}
        
        `}
      >
        <div className={styles.topCTAwrapper}>
          <div className={styles.topCTAbuttonsWrapper}>
            <Button
              loading={markCompletedState.isUpdating}
              disabled={markCompletedState.isUpdating}
              variant="primary"
              onClick={handleMarkAsCompleted}
              loadingText="updating status.."
            >
              {text("markAsCompleted")}
            </Button>
            <Button
              variant="icon"
              className={`${styles.backButton} ${
                markCompletedState.isSuccess && styles.success
              } ${markCompletedState.isError && styles.error}`}
              onClick={handleClose}
            >
              <CloseIcon />
            </Button>
          </div>
        </div>
        <CustomForm
          style={
            {
              ["--custom-form-surface-color"]: "hsl(var(--accent-10))",
            } as CSSProperties
          }
          action={dispatch}
        >
          <FormContentWrapper>
            <CustomInputLabelWrapper>
              <CustomInputLabel htmlFor="title">
                {text("formTitle")}
              </CustomInputLabel>

              <CustomInput
                value={state?.title || ""}
                placeholder={
                  state.title ? state.title : text("placeholderTitle")
                }
                onChange={handleOnChange}
                width="100%"
                name="title"
                id="title"
                className={styles.titleInput}
              />

              <input
                readOnly
                value={taskDTO?.todoId || ""}
                aria-hidden
                style={{ display: "none" }}
                id="todoId"
                name="todoId"
              />
            </CustomInputLabelWrapper>
            <CustomInputLabelWrapper>
              <CustomInputLabel htmlFor="description">
                {text("formDescription")}
              </CustomInputLabel>

              <CustomTextArea
                value={state?.description || ""}
                onChange={handleOnChange}
                placeholder={
                  state.description
                    ? state.description
                    : text("placeholderDescription")
                }
                name="description"
                id="description"
                width="100%"
              />
            </CustomInputLabelWrapper>
            <CustomInputLabelWrapper>
              <CustomInputLabel>{text("formDashboardSelect")}</CustomInputLabel>
              <p className={styles.dashboardSelectDescription}>
                {text("formDashboardSelectDescription")}
              </p>

              <TaskDashboard
                dashboards={dashboards}
                selectedIds={selectedDashboardIds}
                onChange={handleDashboardChange}
              />
            </CustomInputLabelWrapper>
            <div className={styles.statusPriorityDueDateWrapper}>
              {state.statusId !== undefined && (
                <SelectStatus value={state.statusId} onChange={handleOnChange} />
              )}
              {state.priority !== undefined && (
                <TaskPriority value={state.priority} onChange={handleOnChange} />
              )}

              {state && state.dueDate && (
                <>
                  <CustomInputLabelWrapper>
                    <CustomInputLabel htmlFor="dueDate">
                      {text("formDueDate")}
                    </CustomInputLabel>

                    <CustomInput
                      value={formatDate(state.dueDate)}
                      onChange={handleOnChange}
                      name="dueDate"
                      id="dueDate"
                      type="date"
                      suppressHydrationWarning
                      className={styles.dueDateInput}
                    />
                  </CustomInputLabelWrapper>
                </>
              )}
            </div>

            {(contentClicked || content.length === 0) && (
              <>
                <CustomInputLabelWrapper
                  style={{ overflow: "visible" }}
                  key={taskDTO?.content}
                  className={styles.contentWrapper}
                >
                  <CustomInputLabel suppressHydrationWarning htmlFor="content">
                    {text("formContent")}
                  </CustomInputLabel>

                  <TextEditor
                    content={content}
                    setContent={setContent}
                    onChange={handleTextEditorChange}
                  />
                  {content && (
                    <input
                      suppressHydrationWarning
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
              </>
            )}
          </FormContentWrapper>
          {content && !contentClicked && (
            <div
              onClick={() => setContentClicked(true)}
              suppressHydrationWarning
              className={styles.content}
              dangerouslySetInnerHTML={{ __html: state?.content || "" }}
            />
          )}

          {(taskDTO?.priority || taskDTO?.tags) && (
            <>
              <FormContentWrapper>
                <CustomInputLabelWrapper>
                  <CustomInputLabel htmlFor="tags">
                    {text("tagsLabel")}
                  </CustomInputLabel>

                  <CustomInput
                    type="text"
                    placeholder="Tags"
                    id="tags"
                    name="tags"
                    value={rawTagsInput}
                    onChange={handleOnChange}
                  />
                </CustomInputLabelWrapper>
              </FormContentWrapper>
              <div className={styles.info}>
                {taskDTO?.priority && (
                  <Tag variant="priority" priority={taskDTO.priority!} />
                )}

                {taskDTO?.tags && <Tag variant="tag" tags={taskDTO.tags} />}
              </div>
            </>
          )}
          {hasUnsavedChanges && (
            <div className={styles.bottomButtons}>
              <UpdateTaskButton />
              <Button onClick={handleCancel} variant="secondary">
                {text("cancel")}
              </Button>
              <Button
                className={styles.delete}
                onClick={handleMoveToTrash}
                variant="secondary"
              >
                {text("deleteTask")}
              </Button>
            </div>
          )}

          {!hasUnsavedChanges && state.statusId !== StatusId.DELETED && (
            <div className={styles.bottomButtons}>
              <Button
                className={styles.delete}
                onClick={handleMoveToTrash}
                variant="outline"
                type="button"
              >
                {text("deleteTask")}
              </Button>
            </div>
          )}
        </CustomForm>
      </div>
      <div aria-hidden onClick={handleClose} className={styles.taskBackdrop} />
    </Suspense>
  );
};

export const TaskViewer = memo(TaskViewerComponent);
