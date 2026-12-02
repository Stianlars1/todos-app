"use client";
import { updateColumnLayoutSettings } from "@/app/actions/settings/update";
import { UserSettings } from "@/app/actions/user/types";
import { SwitchButton } from "@/components/ui/buttons/switch/switchButton";

export const TaskboardColumnLayoutSwitchButton = ({
  userSettings,
}: {
  userSettings: UserSettings;
}) => {
  const isColumnLayout = userSettings.isColumnLayout;
  const handleSort = async () => {
    if (userSettings.sortManual !== undefined) {
      await updateColumnLayoutSettings({ isColumnLayout: !isColumnLayout });
    }
  };
  return (
    <SwitchButton
      checked={!!isColumnLayout}
      onToggle={() => handleSort()}
      size="xs"
    />
  );
};
