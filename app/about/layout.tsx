import type { Metadata } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://mahidentalcare.in";

export const metadata: Metadata = {
  title: "About Dr. Jarugumalli Mahendra",
  description:
    "Learn about Mahi Dental Care (est. 2010) in Pileru, Andhra Pradesh and Dr. Jarugumalli Mahendra (BDS, RIMS, Implantologist).",
  keywords: [
    "Dr. Jarugumalli Mahendra",
    "Implantologist in Pileru",
    "Dental clinic in Pileru",
    "Best dental hospital in Pileru",
    "Dentist Annamayya District",
  ],
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About Mahi Dental Care & Dr. Jarugumalli Mahendra | Pileru",
    description:
      "Multi-Speciality Dental Hospital in Pileru, Andhra Pradesh led by Dr. Jarugumalli Mahendra (BDS, RIMS, Implantologist).",
    url: `${siteUrl}/about`,
    type: "website",
    images: [
      {
        url: "/mahi-hero-logo.webp",
        width: 1024,
        height: 1024,
        alt: "Mahi Dental Care — Dr. Jarugumalli Mahendra",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About Dr. Jarugumalli Mahendra | Mahi Dental Care",
    description:
      "Multi-Speciality Dental Hospital in Pileru, Andhra Pradesh (est. 2010).",
    images: ["/mahi-hero-logo.webp"],
  },
};

const physicianSchema = {
  "@context": "https://schema.org",
  "@type": "Physician",
  name: "Dr. Jarugumalli Mahendra",
  jobTitle: "Implantologist & Dental Surgeon",
  medicalSpecialty: "Dentistry",
  worksFor: {
    "@type": "Dentist",
    name: "Mahi Dental Care",
    url: siteUrl,
  },
  address: {
    "@type": "PostalAddress",
    streetAddress: "Reddy Colony, opposite Bus Stand, LBS Road",
    addressLocality: "Pileru",
    addressRegion: "Andhra Pradesh",
    postalCode: "517214",
    addressCountry: "IN",
  },
};

const aboutBreadcrumb = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
    { "@type": "ListItem", position: 2, name: "About", item: `${siteUrl}/about` },
  ],
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(physicianSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutBreadcrumb) }}
      />
      {children}
    </>
  );
}
