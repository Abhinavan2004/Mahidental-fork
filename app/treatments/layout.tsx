import type { Metadata } from "next";
import { CORE_TREATMENTS } from "@/lib/coreTreatments";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://mahidentalcare.in";

export const metadata: Metadata = {
  title: "Dental Treatments in Pileru",
  description:
    "Explore 12 dental treatments at Mahi Dental Care, Pileru: Root canal treatment, dental implants, teeth whitening, braces & orthodontics, dentures, pediatric dentistry, and crowns.",
  keywords: [
    "Dental treatments in Pileru",
    "Root canal treatment Pileru",
    "Dental implants Pileru",
    "Teeth whitening Pileru",
    "Braces & orthodontics Pileru",
    "Dentures in Pileru",
    "Pediatric dentist Pileru",
    "Teeth cleaning and scaling Pileru",
  ],
  alternates: { canonical: "/treatments" },
  openGraph: {
    title: "Dental Treatments in Pileru | Mahi Dental Care",
    description:
      "Root canal treatment, dental implants, teeth whitening, braces & orthodontics, dentures & pediatric care at Mahi Dental Care, Pileru.",
    url: `${siteUrl}/treatments`,
    type: "website",
    images: [
      {
        url: "/art/root-canal.webp",
        width: 1024,
        height: 683,
        alt: "Dental Treatments at Mahi Dental Care, Pileru",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Dental Treatments in Pileru | Mahi Dental Care",
    description:
      "Explore 12 dental treatments with interactive 3D guides at Mahi Dental Care, Pileru.",
    images: ["/art/root-canal.webp"],
  },
};

const treatmentsSchema = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Dental Treatments at Mahi Dental Care, Pileru",
  itemListElement: CORE_TREATMENTS.map((item, idx) => ({
    "@type": "ListItem",
    position: idx + 1,
    item: {
      "@type": "MedicalProcedure",
      name: item.title,
      procedureType: item.category,
      image: item.image ? `${siteUrl}${item.image}` : undefined,
    },
  })),
};

const treatmentsBreadcrumb = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
    { "@type": "ListItem", position: 2, name: "Treatments", item: `${siteUrl}/treatments` },
  ],
};

export default function TreatmentsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(treatmentsSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(treatmentsBreadcrumb) }}
      />
      {children}
    </>
  );
}
