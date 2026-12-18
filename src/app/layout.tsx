import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Barlow, Barlow_Semi_Condensed } from "next/font/google";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { SiteHeader } from "@/components/site-header";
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

// Clerk's sign-in and profile components, in LendLoop's tokens and fonts.
const clerkAppearance = {
  variables: {
    colorPrimary: "var(--ll-board)",
    colorPrimaryForeground: "var(--ll-on-board)",
    colorBackground: "var(--ll-ground)",
    colorForeground: "var(--ll-ink)",
    colorMutedForeground: "var(--ll-muted)",
    colorMuted: "var(--ll-surface)",
    colorInput: "var(--ll-surface)",
    colorInputForeground: "var(--ll-ink)",
    colorBorder: "var(--ll-line)",
    colorDanger: "var(--ll-danger)",
    colorRing: "var(--ll-focus)",
    fontFamily: "var(--font-body)",
    borderRadius: "6px",
  },
  elements: {
    // Links take the text color, underlined: the board green is too dark to
    // read as text on the dark theme's panels.
    footerActionLink: { color: "var(--ll-ink)", textDecoration: "underline", textUnderlineOffset: "3px" },
  },
  options: {
    // Hides the orange "Development mode" strip Clerk adds with test keys; its
    // text fails contrast. Production keys never show it.
    unsafe_disableDevelopmentModeWarnings: true,
  },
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
      <body className="flex min-h-full flex-col">
        <ClerkProvider appearance={clerkAppearance}>
          <ConvexClientProvider>
            <SiteHeader />
            {children}
          </ConvexClientProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
