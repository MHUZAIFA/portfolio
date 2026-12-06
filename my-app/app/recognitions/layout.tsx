import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recognitions",
  description: "Awards, letters of appreciation and recommendations received by Mohammed Huzaifa from colleagues and engineering leaders.",
  alternates: { canonical: "/recognitions" },
  openGraph: { title: "Recognitions | Mohammed Huzaifa", description: "Awards, letters of appreciation and recommendations received by Mohammed Huzaifa from colleagues and engineering leaders.", url: "/recognitions", images: ["/opengraph-image"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
