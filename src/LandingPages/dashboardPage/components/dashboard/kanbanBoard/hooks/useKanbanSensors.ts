"use client";
import { MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";

// Extracted so the kanban board only contains wiring. Touch sensor uses a delay
// because on touch devices a pure distance threshold conflicts with scrolling.
export const useKanbanSensors = () => {
  const mouseSensor = useSensor(MouseSensor, {
    activationConstraint: { distance: 8 },
  });
  const touchSensor = useSensor(TouchSensor, {
    activationConstraint: { delay: 250, tolerance: 5, distance: 15 },
  });
  return useSensors(mouseSensor, touchSensor);
};
