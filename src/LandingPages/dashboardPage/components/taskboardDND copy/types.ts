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
  [type in StatusCodes]: TodoDTO[];
};

export interface CategorizedTodosDND_DTO {
  success: boolean;
  message: string;
  data: CategorizedTodosDND;
}
