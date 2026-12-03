import { getTranslations } from "next-intl/server";

import { cn } from "@/lib/utils";

import styles from "./auth-board.module.css";

// Geometry of the drawn board in pixels, shared by the columns and the cards.
const columnLeft = 24;
const columnPitch = 262;
// 12 px into the column, plus the plate's border: the columns are placed inside
// the border, the cards from the plate's outer edge.
const cardInset = 13;
const firstCardTop = 136;
const cardPitch = 96;

const columns = [
  { title: "CREATED", counts: [4, 3], classes: "created" },
  { title: "IN_PROGRESS", counts: [3, 2], classes: "inProgress" },
  { title: "COMPLETED", counts: [3, 4], classes: "completed" },
] as const;

// Where each card is when the loop starts, and its part in the story. The order
// is the paint order: the two cards that are dragged come last, over the rest.
const cards = [
  { task: "sendInvoice", priority: "LOW", column: 2, row: 0, role: "pushed" },
  {
    task: "callPlumber",
    priority: "MEDIUM",
    column: 2,
    row: 1,
    role: "pushed",
  },
  { task: "payRent", priority: "HIGH", column: 2, row: 2, role: "pushed" },
  {
    task: "replyToKari",
    priority: "LOW",
    column: 1,
    row: 1,
    role: "afterFinished",
  },
  {
    task: "readDraft",
    priority: "MEDIUM",
    column: 1,
    row: 2,
    role: "afterFinished",
  },
  {
    task: "bookFlights",
    priority: "LOW",
    column: 0,
    row: 1,
    role: "afterStarted",
  },
  {
    task: "renewPassport",
    priority: "HIGH",
    column: 0,
    row: 2,
    role: "afterStarted",
  },
  {
    task: "waterPlants",
    priority: "LOW",
    column: 0,
    row: 3,
    role: "afterStarted",
  },
  { task: "orderKeys", priority: "MEDIUM", column: 0, row: 3, role: "added" },
  { task: "fixDateBug", priority: "HIGH", column: 1, row: 0, role: "finished" },
  {
    task: "planSprint",
    priority: "MEDIUM",
    column: 0,
    row: 0,
    role: "started",
  },
] as const;

const tagClasses = {
  LOW: "bg-tag-low text-tag-low-foreground",
  MEDIUM: "bg-tag-med text-tag-med-foreground",
  HIGH: "bg-tag-high text-tag-high-foreground",
} as const;

/**
 * The blue half of the sign-in and sign-up pages: a board drawn in HTML, tilted
 * in 3D. In a loop of 12 seconds a task is finished, the next one is started
 * and a new one is created. It is decoration: nothing in it can be reached
 * with the keyboard or is read by a screen reader.
 *
 * The `data-slot` names are what the browser tests measure.
 */
export async function AuthBoard({ className }: { className?: string }) {
  const [board, status, priority, task] = await Promise.all([
    getTranslations("Taskboard.header"),
    getTranslations("Categorized Todos"),
    getTranslations("general.tasks.priority"),
    getTranslations("Auth.board"),
  ]);

  return (
    <div
      data-slot="auth-board"
      aria-hidden="true"
      inert
      className={cn("relative overflow-hidden bg-primary", className)}
    >
      <div className={styles.stage}>
        <div className={styles.plane}>
          <div className={styles.floor} />
          <div data-slot="auth-board-edge" className={styles.edge} />
          <div data-slot="auth-board-plate" className={styles.plate}>
            <div className={styles.header}>
              <div className={styles.heading}>{board("title")}</div>
              <div className={styles.create}>{board("createTask")}</div>
            </div>
            {columns.map(({ title, counts, classes }, index) => (
              <div
                key={title}
                className={styles.column}
                style={{ left: columnLeft + index * columnPitch }}
              >
                <div className={styles.columnTitle}>{status(title)}</div>
                <div className={cn(styles.counts, styles[classes])}>
                  <span className={styles.before}>{counts[0]}</span>
                  <span className={styles.after}>{counts[1]}</span>
                </div>
              </div>
            ))}
          </div>
          {cards.map((card) => (
            <div
              key={card.task}
              className={cn(styles.slot, styles[card.role])}
              style={{
                left: columnLeft + card.column * columnPitch + cardInset,
                top: firstCardTop + card.row * cardPitch,
              }}
            >
              {(card.role === "finished" || card.role === "started") && (
                <div className={styles.shadow} />
              )}
              <div
                data-slot="auth-board-card"
                className={cn(
                  styles.card,
                  (card.role === "pushed" || card.role === "finished") &&
                    styles.done,
                )}
              >
                <span className={styles.check}>
                  <svg viewBox="0 0 18 18">
                    <path
                      className={styles.tick}
                      d="M5 9.4l2.7 2.7 5-5.9"
                      pathLength={1}
                    />
                  </svg>
                </span>
                <span className={styles.title}>{task(card.task)}</span>
                <span className={cn(styles.tag, tagClasses[card.priority])}>
                  {priority(card.priority)}
                </span>
                <span className={styles.bar} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
