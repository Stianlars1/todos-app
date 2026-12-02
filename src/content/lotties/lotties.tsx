"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// lottie-react is ~35 KB gzipped and pulls a DOM-bound renderer, so we defer
// both the library and the JSON payloads with next/dynamic. ssr: false keeps
// the bundle out of the initial HTML and avoids rAF during SSR.
const Lottie = dynamic(() => import("lottie-react"), { ssr: false });

const loadEmail = () => import("./animations/email.json");
const loadSignup = () => import("./animations/signup.json");
const loadSuccess = () => import("./animations/success.json");
const loadTasks = () => import("./animations/tasks.json");

type AnimationProps = { widthHeight?: number };

const useLottieData = (load: () => Promise<{ default: object }>) => {
  const [data, setData] = useState<object | null>(null);
  useEffect(() => {
    let cancelled = false;
    load().then((mod) => {
      if (!cancelled) setData(mod.default);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);
  return data;
};

const LottieAnimation = ({
  animationData,
  widthHeight = 250,
}: {
  animationData: object | null;
  widthHeight?: number;
}) => {
  if (!animationData) return null;
  return (
    <Lottie
      loop
      autoplay
      animationData={animationData}
      rendererSettings={{ preserveAspectRatio: "xMidYMid slice" }}
      style={{ width: `${widthHeight}px`, height: `${widthHeight}px` }}
      className="lottie-animation"
    />
  );
};

export const SuccessAnimation = ({ widthHeight = 250 }: AnimationProps) => (
  <LottieAnimation
    animationData={useLottieData(loadSuccess)}
    widthHeight={widthHeight}
  />
);

export const TasksAnimation = ({ widthHeight = 250 }: AnimationProps) => (
  <LottieAnimation
    animationData={useLottieData(loadTasks)}
    widthHeight={widthHeight}
  />
);

export const SignupAnimation = ({ widthHeight = 250 }: AnimationProps) => (
  <LottieAnimation
    animationData={useLottieData(loadSignup)}
    widthHeight={widthHeight}
  />
);

export const EmailSentAnimation = ({ widthHeight = 250 }: AnimationProps) => (
  <LottieAnimation
    animationData={useLottieData(loadEmail)}
    widthHeight={widthHeight}
  />
);
