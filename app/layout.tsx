import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Investor Q&A sparring partner · unofficial concept for ThatRound",
  description:
    "Rehearse the questions an angel network, syndicate, early-stage VC or SEIS/EIS fund would ask, and get transparent, rubric-based feedback. An unofficial concept, not affiliated with ThatRound.",
};

export const viewport: Viewport = {
  themeColor: "#f6f7f9",
};

const GITHUB = "https://github.com/pigeoncoder1";
const SOURCE = "https://github.com/pigeoncoder1/thatround-concept";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-sm text-slate-600 sm:px-6">
            <p>
              Unofficial concept by{" "}
              <a
                href={GITHUB}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-slate-900 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-900"
              >
                Richie Carter
              </a>
              , built with Claude Code. Not affiliated with or endorsed by ThatRound.{" "}
              <a
                href={SOURCE}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-slate-900 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-900"
              >
                Source code
              </a>
            </p>
            <p className="text-xs text-slate-500">
              Crumbcast and its figures are fictional sample data. Practice feedback only: not investment, tax or legal
              advice. Nothing you type is saved. It stays in this browser tab and, when live AI is on, is sent to the
              Anthropic API to write your questions and feedback.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
