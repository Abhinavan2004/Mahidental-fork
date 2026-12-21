export type CoreTreatment = {
  title: string;
  category: string;
  image?: string;
  procedureId?: string;
};

export const CORE_TREATMENTS: CoreTreatment[] = [
  { title: "General Dentistry", category: "Preventive Care", image: "/art/general-dentistry.webp", procedureId: "checkup" },
  { title: "Root Canal Treatment", category: "Endodontics", image: "/art/root-canal.webp", procedureId: "root-canal" },
  { title: "Tooth Extraction", category: "Oral Surgery", image: "/art/tooth-extraction.webp", procedureId: "extraction" },
  { title: "Dental Fillings", category: "Restorative", image: "/art/dental-fillings.webp", procedureId: "filling" },
  { title: "Teeth Cleaning & Scaling", category: "Preventive Care", image: "/art/teeth-cleaning-scaling.webp", procedureId: "scaling" },
  { title: "Dental Crowns & Bridges", category: "Restorative", image: "/art/dental-crowns-bridges.webp", procedureId: "crown" },
  { title: "Dental Implants", category: "Implantology", image: "/art/dental-implants.webp", procedureId: "implant" },
  { title: "Cosmetic Dentistry", category: "Aesthetic", image: "/art/cosmetic-dentistry.webp", procedureId: "veneers" },
  { title: "Teeth Whitening", category: "Aesthetic", image: "/art/teeth-whitening.webp", procedureId: "whitening" },
  { title: "Pediatric Dentistry", category: "Kids Care", image: "/art/pediatric-dentistry.webp", procedureId: "pediatric" },
  { title: "Dentures", category: "Prosthodontics", image: "/art/dentures.webp", procedureId: "dentures" },
  { title: "Braces & Orthodontics", category: "Orthodontics", image: "/art/braces-orthodontics.webp", procedureId: "braces" },
];
