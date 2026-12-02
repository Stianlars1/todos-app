"use client";
import {
  CustomInputLabel,
  CustomInputLabelWrapper,
} from "@/components/form/components/customInput/customInput";
import { Priority } from "@/app/actions/todos/types";
import { useTranslations } from "next-intl";
import { ChangeEvent } from "react";
import styles from "../css/taskviewer.module.scss";

type Props = {
  value: Priority | undefined;
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void;
};

export const TaskPriority = ({ value, onChange }: Props) => {
  const t = useTranslations("general");

  return (
    <CustomInputLabelWrapper>
      <CustomInputLabel htmlFor="priority">
        {t("tasks.priority.label")}
      </CustomInputLabel>
      <select
        id="priority"
        name="priority"
        className={styles.customSelect}
        value={value?.toLocaleUpperCase() ?? ""}
        onChange={onChange}
      >
        <option value={Priority.LOW}>{t("tasks.priority.LOW")}</option>
        <option value={Priority.MEDIUM}>{t("tasks.priority.MEDIUM")}</option>
        <option value={Priority.HIGH}>{t("tasks.priority.HIGH")}</option>
      </select>
    </CustomInputLabelWrapper>
  );
};
