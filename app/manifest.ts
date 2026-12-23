import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mahi Dental Care — Multi-Speciality Dental Hospital",
    short_name: "Mahi Dental Care",
    description:
      "Interactive 3D dental studio & appointment booking for Mahi Dental Care in Pileru, Andhra Pradesh.",
    start_url: "/",
    display: "standalone",
    background_color: "#121328",
    theme_color: "#121328",
    icons: [
      {
        src: "/apple-touch-icon.png?v=2",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/favicon-512x512.png?v=2",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
