import { TodoDTO } from "../types";

export type StatusCodes =
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "ON_HOLD"
  | "CANCELLED"
  | "DELETED"
  | "CREATED";

export type CategorizedTodosDTO = {
  [key in StatusCodes]: TodoDTO[];
};

export type CategorizedTodosKeys = keyof StatusCodes;

export interface CategorizedTodosResponseDTO {
  success: boolean;
  message: string;
  data: CategorizedTodosDTO;
}
