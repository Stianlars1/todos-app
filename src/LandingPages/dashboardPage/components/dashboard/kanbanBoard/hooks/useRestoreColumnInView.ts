"use client";
import { useEffect } from "react";
import { LOCAL_STORAGE_COLUMN_IN_VIEW_ID } from "./useColumnInView";

// Restores the previously-viewed kanban column on mount by reading localStorage.
// Extracted from kanbanBoard so the side effect is named and the component stays
// focused on drag wiring.
export const useRestoreColumnInView = () => {
  useEffect(() => {
    if (!(LOCAL_STORAGE_COLUMN_IN_VIEW_ID in localStorage)) return;
    const id = localStorage.getItem(LOCAL_STORAGE_COLUMN_IN_VIEW_ID);
    if (!id) return;
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
      inline: "center",
    });
  }, []);
};
