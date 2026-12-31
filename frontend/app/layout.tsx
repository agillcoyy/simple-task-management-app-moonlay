import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Moonlay Task Manager",
  description:
    "Simple Task Management App dengan Kanban Board, Smart Deadline, Activity Timeline, dan Gemini AI Assistant.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen font-sans">
        {children}
      </body>
    </html>
  );
}
