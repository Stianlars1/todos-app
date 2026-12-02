"use client";
import { updateUserSettings } from "@/app/actions/user/api";
import { UserSettings } from "@/app/actions/user/types";
import { SwitchButton } from "@/components/ui/buttons/switch/switchButton";

export const TaskboardLimitTasksSwitchButton = ({
  userSettings,
}: {
  userSettings: UserSettings;
}) => {
  const limitTasks = userSettings.limitTasks;
  const handleSort = async () => {
    if (userSettings.limitTasks !== undefined) {
      await updateUserSettings({ limitTasks: !limitTasks });
    }
  };
  return (
    <SwitchButton
      checked={!!limitTasks}
      onToggle={() => handleSort()}
      size="xs"
    />
  );
};
