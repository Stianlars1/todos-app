import {
  CSSProperties,
  TextareaHTMLAttributes,
  useEffect,
  useRef,
} from "react";
import styles from "./css/customTextArea.module.scss";
import { geistSans } from "@/fonts";

interface CustomTextAreaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  width?: "100%" | "fit-content";
}

const adjustHeight = (el: HTMLTextAreaElement) => {
  el.style.height = "auto";
  el.style.height = el.scrollHeight === 0 ? "fit-content" : `${el.scrollHeight}px`;
};

export const CustomTextArea = ({ width, ...props }: CustomTextAreaProps) => {
  const customStyle: CSSProperties = width
    ? { width, height: "fit-content" }
    : {};

  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  // Attach the resize listener once; <textarea> dispatches `input` on user typing.
  useEffect(() => {
    const el = textAreaRef.current;
    if (!el) return;
    const handler = () => adjustHeight(el);
    adjustHeight(el);
    el.addEventListener("input", handler);
    return () => el.removeEventListener("input", handler);
  }, []);

  // Re-measure when the controlled value changes from the outside (reset, load).
  useEffect(() => {
    const el = textAreaRef.current;
    if (el) adjustHeight(el);
  }, [props.value]);

  return (
    <textarea
      ref={textAreaRef}
      style={customStyle}
      {...props}
      className={`${styles.customTextArea} ${geistSans.className} ${
        props.className ? props.className : " "
      } `}
    />
  );
};
