import Link from "next/link";

const pages = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Mohammed Huzaifa" },
  { href: "/experience", label: "Experience" },
  { href: "/projects", label: "Projects" },
  { href: "/certificates", label: "Certificates" },
  { href: "/recognitions", label: "Recognitions" },
  { href: "/contact", label: "Contact" },
];

/**
 * Plain page links in the server HTML. The visible navigation only mounts after the
 * loading screen, so without this, screen readers and crawlers find no links on first load.
 */
export function SiteLinks() {
  return (
    <nav aria-label="Site pages" className="sr-only">
      <ul>
        {pages.map((p) => (
          <li key={p.href}>
            <Link href={p.href}>{p.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
