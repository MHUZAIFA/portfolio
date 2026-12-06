import type { Metadata } from "next";

// Scores live in the visitor's browser, so there is nothing here for search engines.
export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Space Survival high scores from Mohammed Huzaifa's portfolio.",
  alternates: { canonical: "/leaderboard" },
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
