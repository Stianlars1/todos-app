import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";

import { ThemeProvider } from "@/components/theme/theme-provider";
import { routing } from "@/i18n/routing";

import "../globals.css";

// Only the "TaskBuddy" wordmark is set in Inter, at one weight.
const inter = Inter({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-inter",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return { title: "TaskBuddy", description: t("description") };
}

// Follows the system's scheme, not a theme chosen in the app: the choice is
// stored in the browser and is not known when the document is rendered.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#020817" },
  ],
};

export default async function RootLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const [locale, { PageError, Buttons }] = await Promise.all([
    getLocale(),
    getMessages(),
  ]);

  return (
    // next-themes sets the class and color-scheme on <html> before hydration.
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/* Client components get the locale, and no messages unless a page
            hands them a namespace: texts are rendered on the server. The
            exception is error.tsx, which no server component renders. */}
        <NextIntlClientProvider
          messages={{ PageError, Buttons: { logout: Buttons.logout } }}
        >
          <ThemeProvider>{children}</ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
