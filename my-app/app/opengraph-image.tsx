import { renderSocialCard } from "@/lib/og-card";

export const alt = "Mohammed Huzaifa, Full Stack AI Developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return renderSocialCard(size);
}
