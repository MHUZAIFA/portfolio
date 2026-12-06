import type { Metadata } from "next";
import { projects } from "@/lib/projects-data";

type Props = { params: Promise<{ id: string }>; children: React.ReactNode };

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { id } = await params;
  const project = projects[id];
  if (!project || project.hidden) {
    return { title: "Project not found", robots: { index: false } };
  }

  const title = `${project.name} | Mohammed Huzaifa`;
  const description = project.description;
  const path = `/projects/${project.id}`;

  return {
    title: { absolute: title },
    description,
    keywords: [project.name, ...project.technologies, "Mohammed Huzaifa", "project"],
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: "article",
      images: [{ url: project.image, alt: project.name }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [project.image],
    },
  };
}

export default function ProjectLayout({ children }: Props) {
  return children;
}
