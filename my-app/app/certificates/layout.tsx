import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Certificates",
  description: "Courses and certifications completed by Mohammed Huzaifa in Angular, web development, cloud and AI.",
  alternates: { canonical: "/certificates" },
  openGraph: { title: "Certificates | Mohammed Huzaifa", description: "Courses and certifications completed by Mohammed Huzaifa in Angular, web development, cloud and AI.", url: "/certificates", images: ["/opengraph-image"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
