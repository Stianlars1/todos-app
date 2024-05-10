import { TodoDTO } from "@/types/types";

export type StatusCodes =
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "ON_HOLD"
  | "CANCELLED"
  | "DELETED"
  | "CREATED";

export type CategorizedTodosDND = {
  [key in StatusCodes]: TodoDTO[];
};

export type CategorizedTodosKeys = keyof StatusCodes;

export interface CategorizedTodosDND_DTO {
  success: boolean;
  message: string;
  data: CategorizedTodosDND;
}
