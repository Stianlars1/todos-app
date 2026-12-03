import { useId } from "react";

import styles from "./logo.module.css";

/** The mark beside the wordmark: a blue disc with a white tick in both themes. */
export function Logo({ className }: { className?: string }) {
  const mask = useId();

  return (
    <svg
      viewBox="0 0 1004 1004"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <circle className="fill-primary" cx="502" cy="502" r="502" />
      <mask
        id={mask}
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width="1004"
        height="1004"
      >
        <path
          className={styles.draw}
          d="M170 351L501.65 682.55L985 199"
          pathLength={1}
        />
      </mask>
      <g className="fill-primary-foreground" mask={`url(#${mask})`}>
        <path d="M199.926 492.514C169.075 461.663 169.075 411.643 199.926 380.791C230.778 349.94 280.798 349.94 311.649 380.791L365.389 434.532C366.561 435.703 366.561 437.603 365.389 438.774L257.909 546.254C256.738 547.426 254.838 547.426 253.666 546.254L199.926 492.514Z" />
        <rect
          x="267.102"
          y="559.689"
          width="158"
          height="158"
          transform="rotate(-45 267.102 559.689)"
        />
        <path d="M971.618 324.273L501.651 794.24L389.928 682.517L888.939 183.506L894.913 189.48C928.015 230.991 953.583 276.533 971.618 324.273Z" />
      </g>
    </svg>
  );
}
