"use server";
import { revalidateTag } from "next/cache";
import { CacheKeys } from "@/app/lib/cache/keys";
import { ApiResponse } from "@/types/fetch";
import { customFetch } from "@/utils/fetch/customFetch";
import { HTTP_REQUEST } from "@/utils/fetch/fetch";
import { API_USER_SETTINGS_URL } from "@/utils/urls";
import { UserSettingsSortKey } from "../user/types";
import { getUserId } from "../user/getUserId";

const revalidateUserSettings = () => {
  revalidateTag(CacheKeys.USER_SETTINGS);
  revalidateTag(CacheKeys.USER_DETAILS);
  revalidateTag(CacheKeys.CATEGORIZED_TODOS);
  revalidateTag(CacheKeys.ALL_TODOS);
};

export const updateSortSetting = async ({
  settingKey,
  newSortOrder,
}: {
  settingKey: UserSettingsSortKey;
  newSortOrder: string;
}) => {
  const userId = await getUserId();
  const response = await customFetch<ApiResponse<any>>({
    url: `${API_USER_SETTINGS_URL}/${userId}`,
    options: {
      method: HTTP_REQUEST.PATCH,
      body: JSON.stringify({ [settingKey]: newSortOrder }),
    },
  });
  if (response.isSuccess) revalidateUserSettings();
  return response;
};

export const updateManualSortSetting = async ({
  newSortManualValue,
}: {
  newSortManualValue: boolean;
}) => {
  const userId = await getUserId();
  const response = await customFetch<ApiResponse<any>>({
    url: `${API_USER_SETTINGS_URL}/${userId}`,
    options: {
      method: HTTP_REQUEST.PATCH,
      body: JSON.stringify({ sortManual: newSortManualValue }),
    },
  });
  if (response.isSuccess) revalidateUserSettings();
  return response;
};

export const updateColumnLayoutSettings = async ({
  isColumnLayout,
}: {
  isColumnLayout: boolean;
}) => {
  const userId = await getUserId();
  const response = await customFetch<ApiResponse<any>>({
    url: `${API_USER_SETTINGS_URL}/${userId}`,
    options: {
      method: HTTP_REQUEST.PATCH,
      body: JSON.stringify({ isColumnLayout }),
    },
  });
  if (response.isSuccess) revalidateUserSettings();
  return response;
};
