import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const montreal = {
  "@type": "PostalAddress",
  addressLocality: "Montreal",
  addressRegion: "QC",
  addressCountry: "CA",
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${SITE_URL}/#person`,
      name: SITE_NAME,
      alternateName: ["Huzaifa Anjum", "MHUZAIFA"],
      url: SITE_URL,
      image: `${SITE_URL}/imgs/huzaifa-profile.jpg`,
      description:
        "Full stack AI developer at Air Canada in Montreal, Microsoft Dynamics 365 customizer and UI/UX designer.",
      jobTitle: "Full Stack Developer",
      worksFor: { "@type": "Organization", name: "Air Canada", url: "https://www.aircanada.com" },
      alumniOf: [
        { "@type": "CollegeOrUniversity", name: "Concordia University" },
        { "@type": "CollegeOrUniversity", name: "University of Mumbai" },
      ],
      address: montreal,
      sameAs: [
        "https://github.com/MHUZAIFA",
        "https://www.linkedin.com/in/huzaifa-anjum/",
        "https://x.com/_huzaifaanjum_",
      ],
      knowsAbout: [
        "Full Stack Development",
        "Artificial Intelligence",
        "Microsoft Dynamics 365",
        "React",
        "Next.js",
        "Angular",
        "TypeScript",
        "Node.js",
        ".NET",
        "Python",
        "Azure",
        "AWS",
        "UI/UX Design",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      publisher: { "@id": `${SITE_URL}/#person` },
      inLanguage: "en",
    },
    {
      "@type": "ProfilePage",
      "@id": `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: `${SITE_NAME} | Full Stack AI Developer`,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: { "@id": `${SITE_URL}/#person` },
      inLanguage: "en",
    },
  ],
};

/** JSON-LD for search engines. Rendered as a plain script so it is in the server HTML. */
export function StructuredData() {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
    />
  );
}
