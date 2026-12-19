import "./globals.css";
import type { Metadata, Viewport } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://mahidentalcare.in";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Mahi Dental Care | Best Dental Hospital & Dentist in Pileru",
  description:
    "Mahi Dental Care in Pileru, Andhra Pradesh — Dr. Jarugumalli Mahendra (BDS, RIMS, Implantologist). Root canal treatment, dental implants, teeth whitening, braces & orthodontics in Pileru.",
  keywords: [
    "Dentist in Pileru",
    "Dental clinic in Pileru",
    "Best dental hospital in Pileru",
    "Dr. Jarugumalli Mahendra",
    "Implantologist in Pileru",
    "Root canal treatment Pileru",
    "Dental implants Pileru",
    "Teeth whitening Pileru",
    "Braces & orthodontics Pileru",
  ],
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    title: "Mahi Dental Care | Pileru",
    description:
      "Multi-Speciality Dental Hospital in Pileru, Andhra Pradesh. Open daily 9:00 AM–9:00 PM.",
    url: siteUrl,
    siteName: "Mahi Dental Care",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mahi Dental Care | Pileru",
    description:
      "Multi-Speciality Dental Hospital in Pileru, Andhra Pradesh. Open daily 9:00 AM–9:00 PM.",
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
  name: "Mahi Dental Care",
  url: siteUrl,
  telephone: "+91-81213-29450",
  founder: {
    "@type": "Person",
    name: "Dr. Jarugumalli Mahendra",
    jobTitle: "Implantologist",
  },
  areaServed: {
    "@type": "City",
    name: "Pileru, Andhra Pradesh",
  },
  medicalSpecialty: "Dentistry",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Reddy Colony, opposite Bus Stand, LBS Road",
    addressLocality: "Pileru",
    addressRegion: "Andhra Pradesh",
    postalCode: "517214",
    addressCountry: "IN",
  },
  openingHours: "Mo-Su 09:00-21:00",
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
        {children}
      </body>
    </html>
  );
}
