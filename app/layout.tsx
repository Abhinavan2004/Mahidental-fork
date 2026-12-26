import "./globals.css";
import type { Metadata, Viewport } from "next";
import { CLINIC_INFO } from "@/lib/clinicInfo";
import { CORE_TREATMENTS } from "@/lib/coreTreatments";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://mahidentalcare.in";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Mahi Dental Care | Best Dental Hospital & Dentist in Pileru",
    template: "%s | Mahi Dental Care, Pileru",
  },
  description:
    "Mahi Dental Care in Pileru, Annamayya District, Andhra Pradesh — Dr. Jarugumalli Mahendra (BDS, RIMS, Implantologist). Root canal treatment, dental implants, teeth whitening, braces, dentures & pediatric dentistry.",
  keywords: [
    "Dentist in Pileru",
    "Dental clinic in Pileru",
    "Best dental hospital in Pileru",
    "Dental clinic Annamayya District",
    "Dentist near Kalikiri",
    "Dentist near Vayalpad",
    "Dr. Jarugumalli Mahendra",
    "Implantologist in Pileru",
    "Root canal treatment Pileru",
    "Dental implants Pileru",
    "Teeth whitening Pileru",
    "Braces & orthodontics Pileru",
    "Pediatric dentist Pileru",
    "Dentures in Pileru",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.svg?v=3", type: "image/svg+xml" },
      { url: "/favicon.ico?v=3", sizes: "any" },
      { url: "/favicon-16x16.png?v=3", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png?v=3", sizes: "32x32", type: "image/png" },
      { url: "/favicon-512x512.png?v=3", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png?v=3", sizes: "180x180" }],
  },
  openGraph: {
    title: "Mahi Dental Care | Best Dental Hospital & Dentist in Pileru",
    description:
      "Multi-Speciality Dental Hospital in Pileru, Andhra Pradesh led by Dr. Jarugumalli Mahendra (BDS, RIMS, Implantologist). Open daily 9:00 AM–9:00 PM.",
    url: siteUrl,
    siteName: "Mahi Dental Care",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "/mahi-hero-logo.webp?v=2",
        width: 1024,
        height: 1024,
        alt: "Mahi Dental Care — Multi-Speciality Dental Hospital in Pileru",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Mahi Dental Care | Best Dental Hospital in Pileru",
    description:
      "Multi-Speciality Dental Hospital in Pileru, Andhra Pradesh. Root canal, implants, braces, whitening & kids care. Open daily 9:00 AM–9:00 PM.",
    images: ["/mahi-hero-logo.webp?v=2"],
  },
};

export const viewport: Viewport = {
  themeColor: "#121328",
  width: "device-width",
  initialScale: 1,
};

const localBusinessSchema = {
  "@context": "https://schema.org",
  "@type": "Dentist",
  name: CLINIC_INFO.name,
  description:
    "Multi-Speciality Dental Hospital in Pileru, Andhra Pradesh offering painless root canal treatment, dental implants, orthodontics, cosmetic dentistry, dentures, and pediatric dental care.",
  url: siteUrl,
  logo: `${siteUrl}/mahi-hero-logo.webp?v=2`,
  image: `${siteUrl}/mahi-hero-logo.webp?v=2`,
  telephone: "+91-81213-29450",
  priceRange: "₹₹",
  currenciesAccepted: "INR",
  paymentAccepted: "Cash, UPI, Debit Card, Credit Card",
  hasMap: CLINIC_INFO.mapUrl,
  contactPoint: CLINIC_INFO.phones.map((phone) => ({
    "@type": "ContactPoint",
    telephone: phone,
    contactType: "appointments",
    areaServed: "IN",
    availableLanguage: ["English", "Telugu"],
  })),
  founder: {
    "@type": "Person",
    name: CLINIC_INFO.doctor.name,
    jobTitle: CLINIC_INFO.doctor.designation,
  },
  areaServed: [
    { "@type": "City", name: "Pileru" },
    { "@type": "City", name: "Kalikiri" },
    { "@type": "City", name: "Vayalpad" },
    { "@type": "City", name: "Madanapalle" },
    { "@type": "City", name: "Tirupati" },
    { "@type": "AdministrativeArea", name: "Annamayya District, Andhra Pradesh" },
  ],
  medicalSpecialty: [
    "Dentistry",
    "Endodontics",
    "Implantology",
    "Orthodontics",
    "Prosthodontics",
    "PediatricDentistry",
  ],
  availableService: CORE_TREATMENTS.map((t) => ({
    "@type": "MedicalProcedure",
    name: t.title,
    procedureType: t.category,
  })),
  address: {
    "@type": "PostalAddress",
    streetAddress: "Reddy Colony, opposite Bus Stand, LBS Road",
    addressLocality: "Pileru",
    addressRegion: "Andhra Pradesh",
    postalCode: "517214",
    addressCountry: "IN",
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      opens: "09:00",
      closes: "21:00",
    },
  ],
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What are the clinic timings for Mahi Dental Care in Pileru?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Mahi Dental Care in Pileru is open daily from 9:00 AM to 9:00 PM, including Sundays.",
      },
    },
    {
      "@type": "Question",
      name: "Where is Mahi Dental Care located in Pileru?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Mahi Dental Care is located at Reddy Colony, opposite Bus Stand, LBS Road / Pileru Main Road, Pileru, Andhra Pradesh 517214.",
      },
    },
    {
      "@type": "Question",
      name: "Who is the lead dentist at Mahi Dental Care?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Dr. Jarugumalli Mahendra (BDS, RIMS, Implantologist) leads Mahi Dental Care, providing root canal treatment, dental implants, braces, dentures, and family dental care.",
      },
    },
    {
      "@type": "Question",
      name: "How can I book an appointment at Mahi Dental Care?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "You can book an appointment online on our website, via WhatsApp, or by calling +91 81213 29450 or +91 63000 69849.",
      },
    },
  ],
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(localBusinessSchema),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqSchema),
          }}
        />
        {children}
      </body>
    </html>
  );
}
