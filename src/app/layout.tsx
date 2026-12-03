import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";

import { ThemeProvider } from "@/components/theme/theme-provider";

import "./globals.css";

// Only the "TaskBuddy" wordmark is set in Inter, at one weight.
const inter = Inter({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TaskBuddy",
  description: "Boards and tasks, in one place.",
};

// Follows the system's scheme, not a theme chosen in the app: the choice is
// stored in the browser and is not known when the document is rendered.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#020817" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // next-themes sets the class and color-scheme on <html> before hydration.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
