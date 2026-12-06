import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { visibleProjectIds } from "@/lib/projects-data";

type Entry = MetadataRoute.Sitemap[number];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const pages: [string, Entry["changeFrequency"], number][] = [
    ["", "weekly", 1],
    ["/projects", "weekly", 0.9],
    ["/about", "monthly", 0.8],
    ["/experience", "monthly", 0.8],
    ["/contact", "monthly", 0.7],
    ["/certificates", "monthly", 0.6],
    ["/recognitions", "monthly", 0.5],
  ];

  return [
    ...pages.map(([path, changeFrequency, priority]) => ({
      url: `${SITE_URL}${path}`,
      lastModified,
      changeFrequency,
      priority,
    })),
    ...visibleProjectIds.map((id) => ({
      url: `${SITE_URL}/projects/${id}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
