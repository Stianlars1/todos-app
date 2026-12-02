"use client";
import {
  CustomInputLabel,
  CustomInputLabelWrapper,
} from "@/components/form/components/customInput/customInput";
import { StatusId } from "@/app/actions/todos/types";
import { useTranslations } from "next-intl";
import { ChangeEvent } from "react";
import styles from "../css/taskviewer.module.scss";

type Props = {
  value: StatusId | undefined;
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void;
};

export const SelectStatus = ({ value, onChange }: Props) => {
  const t = useTranslations("general");

  return (
    <CustomInputLabelWrapper>
      <CustomInputLabel htmlFor="statusId">
        {t("tasks.status.label")}
      </CustomInputLabel>

      <select
        id="statusId"
        name="statusId"
        value={value ?? ""}
        onChange={onChange}
        className={styles.customSelect}
      >
        <option value="" disabled>
          {t("tasks.status.selectStatus")}
        </option>
        <option value={StatusId.CREATED}>{t("tasks.status.CREATED")}</option>
        <option value={StatusId.ON_HOLD}>{t("tasks.status.ON_HOLD")}</option>
        <option value={StatusId.PENDING}>{t("tasks.status.PENDING")}</option>
        <option value={StatusId.IN_PROGRESS}>
          {t("tasks.status.IN_PROGRESS")}
        </option>
        <option value={StatusId.COMPLETED}>
          {t("tasks.status.COMPLETED")}
        </option>
        <option value={StatusId.CANCELLED}>
          {t("tasks.status.CANCELLED")}
        </option>
        <option value={StatusId.DELETED}>{t("tasks.status.DELETED")}</option>
      </select>
    </CustomInputLabelWrapper>
  );
};
