import { ThemeToggle } from "@/components/theme/theme-toggle";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="font-wordmark text-2xl font-semibold tracking-tight">
        TaskBuddy
      </h1>
      <p className="text-sm text-muted-foreground">
        The new app is being built on this branch.
      </p>
      <ThemeToggle
        labels={{
          trigger: "Theme",
          light: "Light",
          dark: "Dark",
          system: "System",
        }}
      />
    </main>
  );
}
