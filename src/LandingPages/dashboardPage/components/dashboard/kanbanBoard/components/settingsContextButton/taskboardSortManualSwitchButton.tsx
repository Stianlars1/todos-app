"use client";
import { updateManualSortSetting } from "@/app/actions/settings/update";
import { UserSettings } from "@/app/actions/user/types";
import { SwitchButton } from "@/components/ui/buttons/switch/switchButton";

export const TaskboardSortManualSwitchButton = ({
  userSettings,
}: {
  userSettings: UserSettings;
}) => {
  const sortManual = userSettings.sortManual;
  const dragAndDropEnabled = !userSettings.sortManual;
  const handleSort = async () => {
    void await updateManualSortSetting({
      newSortManualValue: !sortManual,
    });
  };
  return (
    <SwitchButton
      checked={dragAndDropEnabled}
      onToggle={() => handleSort()}
      size="xs"
    />
  );
};
