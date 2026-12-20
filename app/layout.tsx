import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import NavSidebar from "@/components/NavSidebar";
import FeedbackToasts from "@/components/gamification/FeedbackToasts";
import StoreHydrator from "@/components/gamification/StoreHydrator";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "CKA Trainer",
  description:
    "Gamified CKA exam prep with a real kubectl terminal on a local kind cluster.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans`}>
        <StoreHydrator />
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2">Skip to content</a>
        <div className="flex h-dvh flex-col overflow-hidden md:flex-row">
          <NavSidebar />
          <main id="main-content" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:px-8 md:py-10">{children}</div>
          </main>
        </div>
        <FeedbackToasts />
      </body>
    </html>
  );
}
