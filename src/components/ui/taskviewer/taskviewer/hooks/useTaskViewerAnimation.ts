"use client";
import { useCallback, useEffect, useState } from "react";

const EXIT_ANIMATION_MS = 350;
const ENTER_ANIMATION_DELAY_MS = 50;

type Options = {
  isTaskLoaded: boolean;
  onClose: () => void;
};

export const useTaskViewerAnimation = ({ isTaskLoaded, onClose }: Options) => {
  const [startAnimation, setStartAnimation] = useState(false);
  const [endAnimation, setEndAnimation] = useState(false);

  const triggerClose = useCallback(() => {
    setEndAnimation(true);
    window.setTimeout(() => {
      setEndAnimation(false);
      setStartAnimation(false);
      onClose();
    }, EXIT_ANIMATION_MS);
  }, [onClose]);

  // Enter animation + body scroll lock + ESC-to-close. Handler lives inside the
  // effect so add/remove reference the same function.
  useEffect(() => {
    if (typeof document === "undefined") return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") triggerClose();
    };
    window.addEventListener("keydown", onKeyDown);

    if (!isTaskLoaded) {
      document.body.style.overflow = "auto";
      return () => window.removeEventListener("keydown", onKeyDown);
    }

    document.body.style.overflow = "hidden";
    const enterTimeout = window.setTimeout(
      () => setStartAnimation(true),
      ENTER_ANIMATION_DELAY_MS,
    );

    return () => {
      window.clearTimeout(enterTimeout);
      window.removeEventListener("keydown", onKeyDown);
      setStartAnimation(false);
      document.body.style.overflow = "auto";
    };
  }, [isTaskLoaded, triggerClose]);

  return { startAnimation, endAnimation, triggerClose };
};
