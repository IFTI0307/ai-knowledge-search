import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Internal Knowledge Search",
  description: "Get accurate answers from your company knowledge.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}