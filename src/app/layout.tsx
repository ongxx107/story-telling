import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Storyturn", template: "%s · Storyturn" },
  description:
    "A caregiver-supervised, turn-taking story prototype with a bounded intent matcher, a minimal event log and an explainable knowledge-graph search.",
};

export const viewport: Viewport = { themeColor: "#faf5ea" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
