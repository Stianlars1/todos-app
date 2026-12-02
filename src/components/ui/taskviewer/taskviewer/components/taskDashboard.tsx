"use client";
import { ChangeEvent } from "react";
import styles from "../css/taskviewer.module.scss";

type DashboardOption = { dashboardId: number; name: string };

type Props = {
  dashboards: DashboardOption[] | null;
  selectedIds: number[];
  onChange: (selectedIds: number[]) => void;
};

export const TaskDashboard = ({ dashboards, selectedIds, onChange }: Props) => {
  const handleChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const options = e.target.options;
    const next: number[] = [];
    for (let i = 0; i < options.length; i++) {
      if (options[i].selected) next.push(parseInt(options[i].value, 10));
    }
    onChange(next);
  };

  return (
    <select
      id="dashboardIds"
      name="dashboardIds"
      multiple
      size={dashboards?.length || 1}
      value={selectedIds.map(String)}
      onChange={handleChange}
      className={styles.dashboardSelect}
    >
      {dashboards?.map((dashboard) => (
        <option
          className={styles.dashboardOption}
          key={dashboard.dashboardId}
          value={dashboard.dashboardId}
        >
          {dashboard.name}
        </option>
      ))}
    </select>
  );
};
