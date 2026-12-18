import type { Metadata } from "next";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import { ThemeScript } from "@/components/theme-script";
import { cn } from "@/lib/utils";
import "./globals.css";

const body = Barlow({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-body",
});

const display = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "LendLoop",
  description: "A neighborhood board for lending and borrowing tools.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // ThemeScript may set data-theme before hydration.
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("h-full antialiased", body.variable, display.variable)}
    >
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
