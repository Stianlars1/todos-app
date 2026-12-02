import {useLocale} from "next-intl";
import {getLocale} from "next-intl/server";

// Backend base URL. Override via NEXT_PUBLIC_API_BASE_URL in .env for local
// development against a local backend. Default points at the Caddy-hosted
// production API (NOT the Vercel-hosted frontend at app.taskbuddy.dev).
const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://api.taskbuddy.dev";

// Auth
<<<<<<< Updated upstream
export const API_AUTH_URL = "https://api.taskbuddy.dev/api/auth";
export const API_AUTH_SIGN_IN_URL =
  "https://api.taskbuddy.dev/api/auth/sign-in";
export const API_AUTH_SIGN_UP_URL =
  "https://api.taskbuddy.dev/api/auth/sign-up";
export const API_REFRESH_TOKEN_URL =
  "https://api.taskbuddy.dev/api/auth/refresh";

// User
export const API_USER_URL = "https://api.taskbuddy.dev/api/user";
export const API_USER_BASIC_URL = "https://api.taskbuddy.dev/api/user/basic";
export const API_DELETE_USER_URL = "https://api.taskbuddy.dev/api/user";
export const API_USER_SETTINGS_URL =
  "https://api.taskbuddy.dev/api/user/settings"; // add /:userId to get a specific user's profile picture (PATCH)
export const API_USER_PREFERENCES =
  "https://api.taskbuddy.dev/api/user/preferences"; // add /:userId to get a specific user's profile picture (PATCH)
export const API_USER_UPDATE_PASSWORD_URL =
  "https://api.taskbuddy.dev/api/user/update-current-password"; // add /:userId to get a specific user's profile picture (PATCH)
export const API_USER_PASSWORD_MATCH_URL =
  "https://api.taskbuddy.dev/api/user/password-match"; // add /:userId to get a specific user's profile picture (PATCH)

// Todos
export const API_TODOS_URL = "https://api.taskbuddy.dev/api/todos"; // GET
export const API_TODOS_BY_ACTIVE_DASHBOARD =
  "https://api.taskbuddy.dev/api/todos/by-active-dashboard"; // GET
export const API_TODOS_ALL_BY_DASHBOARDNAME =
  "https://api.taskbuddy.dev/api/todos/by-dashboard-name"; // GET
export const API_TASKS_SEARCH = "https://api.taskbuddy.dev/api/todos/search"; // GET
export const API_TODOS_UPCOMING_DEADLINES_URL =
  "https://api.taskbuddy.dev/api/todos/upcoming-deadlines"; // GET
export const API_TODOS_UPCOMING_DEADLINES_BY_DASHBOARDNAME_URL =
  "https://api.taskbuddy.dev/api/todos/upcoming-deadlines-by-dashboard-name"; // GET
export const API_TODOS_OVERDUE_URL =
  "https://api.taskbuddy.dev/api/todos/overdue"; // GET
export const API_TODOS_OVERDUE_BY_DASHBOARDNAME_URL =
  "https://api.taskbuddy.dev/api/todos/overdue-by-dashboard-name"; // GET
export const API_TODOS_DUE_TODAY_URL =
  "https://api.taskbuddy.dev/api/todos/today"; // GET
export const API_TODOS_DUE_TODAY_COUNT_URL =
  "https://api.taskbuddy.dev/api/todos/todays-due-count"; // GET
=======
export const API_AUTH_URL = `${API_BASE}/api/auth`;
export const API_AUTH_SIGN_IN_URL = `${API_BASE}/api/auth/sign-in`;
export const API_AUTH_SIGN_UP_URL = `${API_BASE}/api/auth/sign-up`;
export const API_REFRESH_TOKEN_URL = `${API_BASE}/api/auth/refresh`;

// User
export const API_USER_URL = `${API_BASE}/api/user`;
export const API_USER_BASIC_URL = `${API_BASE}/api/user/basic`;
export const API_DELETE_USER_URL = `${API_BASE}/api/user`;
export const API_USER_SETTINGS_URL = `${API_BASE}/api/user/settings`;
export const API_USER_PREFERENCES = `${API_BASE}/api/user/preferences`;
export const API_USER_UPDATE_PASSWORD_URL = `${API_BASE}/api/user/update-current-password`;
export const API_USER_PASSWORD_MATCH_URL = `${API_BASE}/api/user/password-match`;

// Todos
export const API_TODOS_URL = `${API_BASE}/api/todos`;
export const API_TODOS_BY_ACTIVE_DASHBOARD = `${API_BASE}/api/todos/by-active-dashboard`;
export const API_TODOS_ALL_BY_DASHBOARDNAME = `${API_BASE}/api/todos/by-dashboard-name`;
export const API_TASKS_SEARCH = `${API_BASE}/api/todos/search`;
export const API_TODOS_UPCOMING_DEADLINES_URL = `${API_BASE}/api/todos/upcoming-deadlines`;
export const API_TODOS_UPCOMING_DEADLINES_BY_DASHBOARDNAME_URL = `${API_BASE}/api/todos/upcoming-deadlines-by-dashboard-name`;
export const API_TODOS_OVERDUE_URL = `${API_BASE}/api/todos/overdue`;
export const API_TODOS_OVERDUE_BY_DASHBOARDNAME_URL = `${API_BASE}/api/todos/overdue-by-dashboard-name`;
export const API_TODOS_DUE_TODAY_URL = `${API_BASE}/api/todos/today`;
export const API_TODOS_DUE_TODAY_COUNT_URL = `${API_BASE}/api/todos/todays-due-count`;
>>>>>>> Stashed changes
export const API_TODOS_UPDATE_URL = API_TODOS_URL; // PUT
export const API_TODOS_CREATE_URL = API_TODOS_URL; // POST
export const API_TASKS_URL = API_TODOS_URL; // GET

<<<<<<< Updated upstream
export const API_TODOS_CATEGORIZED_URL =

  "https://api.taskbuddy.dev/api/todos/categorized"; // GET
export const API_TODOS_CATEGORIZED_BY_DASHBOARDNAME_URL =
  "https://api.taskbuddy.dev/api/todos/categorized-by-dashboard-name"; // GET
export const API_COLUMNS_AND_TODOS_BY_DASHBOARDNAME_URL =
  "https://api.taskbuddy.dev/api/todos/columns-and-tasks-by-dashboard-name"; // GET ? dashboardName=<dashboardName>
// Tags
export const API_ALL_TAGS = "https://api.taskbuddy.dev/api/todos/all-tags"; // GET
export const API_TASKS_AND_TAGS_GROUPED =
  "https://api.taskbuddy.dev/api/todos/tags-and-tasks"; // GET
export const API_TAG_SEARCH = "https://api.taskbuddy.dev/api/todos/by-tag"; // GET with ?tagName=<tagname>

// Drag Drop
export const API_DRAG_DROP_TODOS_SORT_INDEX =
  "https://api.taskbuddy.dev/api/drag-drop/tasks/update-sort-index"; // post
export const API_DRAG_DROP_TODOS_MOVE =
  "https://api.taskbuddy.dev/api/drag-drop/tasks/move"; // PUT
export const API_DRAG_DROP_CATEGORIZED_UPDATE_ORDER =
  "https://api.taskbuddy.dev/api/drag-drop/categories/display-order"; // PUT

// Profile pictures
export const API_PROFILE_PICTURES_URL =
  "https://api.taskbuddy.dev/api/profile-pictures"; // add /:userId to get a specific user's profile picture (POST + GET)

// reset password
// forgot password
export const API_PASSWORD_FORGOT_URL =
  "https://api.taskbuddy.dev/api/user/forgot-password";
export const API_PASSWORD_RESET_URL =
  "https://api.taskbuddy.dev/api/user/reset-password";

// DASHBOARDS
export const API_DASHBOARD_URL = "https://api.taskbuddy.dev/api/dashboards";
export const API_DASHBOARD_UPDATE_URL =
  "https://api.taskbuddy.dev/api/dashboards/update";
export const API_DASHBOARD_DELETE_URL =
  "https://api.taskbuddy.dev/api/dashboards/delete";
export const API_DASHBOARD_ONLY_URL =
  "https://api.taskbuddy.dev/api/dashboards/only";
export const API_DASHBOARD_UPDATE_ID_URL =
  "https://api.taskbuddy.dev/api/dashboards/update-active-dashboard";
=======
export const API_TODOS_CATEGORIZED_URL = `${API_BASE}/api/todos/categorized`;
export const API_TODOS_CATEGORIZED_BY_DASHBOARDNAME_URL = `${API_BASE}/api/todos/categorized-by-dashboard-name`;
export const API_COLUMNS_AND_TODOS_BY_DASHBOARDNAME_URL = `${API_BASE}/api/todos/columns-and-tasks-by-dashboard-name`;

// Tags
export const API_ALL_TAGS = `${API_BASE}/api/todos/all-tags`;
export const API_TASKS_AND_TAGS_GROUPED = `${API_BASE}/api/todos/tags-and-tasks`;
export const API_TAG_SEARCH = `${API_BASE}/api/todos/by-tag`;

// Drag Drop
export const API_DRAG_DROP_TODOS_SORT_INDEX = `${API_BASE}/api/drag-drop/tasks/update-sort-index`;
export const API_DRAG_DROP_TODOS_MOVE = `${API_BASE}/api/drag-drop/tasks/move`;
export const API_DRAG_DROP_CATEGORIZED_UPDATE_ORDER = `${API_BASE}/api/drag-drop/categories/display-order`;

// Profile pictures
export const API_PROFILE_PICTURES_URL = `${API_BASE}/api/profile-pictures`;

// Password flows
export const API_PASSWORD_FORGOT_URL = `${API_BASE}/api/user/forgot-password`;
export const API_PASSWORD_RESET_URL = `${API_BASE}/api/user/reset-password`;

// Dashboards
export const API_DASHBOARD_URL = `${API_BASE}/api/dashboards`;
export const API_DASHBOARD_UPDATE_URL = `${API_BASE}/api/dashboards/update`;
export const API_DASHBOARD_DELETE_URL = `${API_BASE}/api/dashboards/delete`;
export const API_DASHBOARD_ONLY_URL = `${API_BASE}/api/dashboards/only`;
export const API_DASHBOARD_UPDATE_ID_URL = `${API_BASE}/api/dashboards/update-active-dashboard`;
>>>>>>> Stashed changes

// Frontend URLS
export const ROUTE_ROOT = "/";
export const ROUTE_SIGN_IN = "/sign-in";
export const ROUTE_LOG_OUT = "/logout";
export const ROUTE_SIGN_UP = "/sign-up";
export const ROUTE_FORGOT_PASSWORD = "/forgot-password";
export const ROUTE_RESET_PASSWORD = "/reset-password";

export const useLinkUrl = (href: string) => {
  const locale = useLocale();
  return `/${locale}${href}`;
};

export const getLinkUrl = (href: string) => {
  const locale = getLocale();
  return `/${locale}${href}`;
};
