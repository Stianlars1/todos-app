"use client";
import { Button } from "@stianlarsen/react-ui-kit";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import {
  ReactElement,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { MdClose } from "react-icons/md";
import "./css/modal.css";

type ModalProps = {
  children: ReactNode | ReactNode[] | ReactElement | ReactElement[];
  onClose?: () => void;
  hasUnsavedChanges?: boolean;
  replaceUrl?: boolean;
  url?: string;
  closeButton?: boolean;
  className?: string;
};

export const Modal = ({
  onClose,
  children,
  hasUnsavedChanges,
  replaceUrl = false,
  url = "",
  closeButton,
  className = "",
}: ModalProps) => {
  const modalRef = useRef<HTMLDialogElement | null>(null);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const locale = useLocale();
  const router = useRouter();
  const text = useTranslations("general");

  const performClose = useCallback(() => {
    if (replaceUrl) {
      const nextUrl = url ? `/${locale}/${url}` : `/${locale}`;
      router.replace(nextUrl, undefined);
    }
    onClose?.();
    const el = modalRef.current;
    if (el?.open) el.close();
  }, [replaceUrl, url, locale, router, onClose]);

  const requestClose = useCallback(() => {
    if (hasUnsavedChanges) {
      setConfirmingClose(true);
      return;
    }
    performClose();
  }, [hasUnsavedChanges, performClose]);

  useEffect(() => {
    const el = modalRef.current;
    if (!el) return;

    document.body.setAttribute("taskviewer-modal-open", "true");

    if (!el.open) {
      el.setAttribute("tabindex", "-1");
      el.showModal();
    }

    return () => {
      document.body.removeAttribute("taskviewer-modal-open");
      if (el.open) el.close();
    };
  }, []);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      requestClose();
    }
  };

  return (
    <dialog
      className={`modal ${className}`}
      id="modal"
      ref={modalRef}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
    >
      {closeButton && (
        <Button
          className="modal__closeButton"
          variant="icon"
          onClick={requestClose}
          tabIndex={0}
        >
          <MdClose />
        </Button>
      )}
      <div className="modal__backdrop-clickable" onClick={requestClose} />
      {children}
      {confirmingClose && (
        <div
          className="modal__confirm-overlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="modal-confirm-title"
        >
          <div className="modal__confirm-box">
            <p id="modal-confirm-title">
              {text("tasks.CREATION.messages.UNSAVED_CHANGES")}
            </p>
            <div className="modal__confirm-actions">
              <Button
                variant="secondary"
                onClick={() => setConfirmingClose(false)}
              >
                {text("tasks.CREATION.messages.KEEP_EDITING")}
              </Button>
              <Button variant="primary" onClick={performClose}>
                {text("tasks.CREATION.messages.DISCARD_CHANGES")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
};
