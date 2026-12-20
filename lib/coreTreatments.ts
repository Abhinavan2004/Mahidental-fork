export type CoreTreatment = {
  title: string;
  category: string;
  image?: string;
  procedureId?: string;
};

export const CORE_TREATMENTS: CoreTreatment[] = [
  { title: "General Dentistry", category: "Preventive Care", image: "/art/general-dentistry.jpg", procedureId: "checkup" },
  { title: "Root Canal Treatment", category: "Endodontics", image: "/art/root-canal.jpg", procedureId: "root-canal" },
  { title: "Tooth Extraction", category: "Oral Surgery", image: "/art/tooth-extraction.jpg", procedureId: "extraction" },
  { title: "Dental Fillings", category: "Restorative", image: "/art/dental-fillings.jpg", procedureId: "filling" },
  { title: "Teeth Cleaning & Scaling", category: "Preventive Care", image: "/art/teeth-cleaning-scaling.jpg", procedureId: "scaling" },
  { title: "Dental Crowns & Bridges", category: "Restorative", image: "/art/dental-crowns-bridges.jpg", procedureId: "crown" },
  { title: "Dental Implants", category: "Implantology", image: "/art/dental-implants.jpg", procedureId: "implant" },
  { title: "Cosmetic Dentistry", category: "Aesthetic", image: "/art/cosmetic-dentistry.jpg", procedureId: "veneers" },
  { title: "Teeth Whitening", category: "Aesthetic", image: "/art/teeth-whitening.jpg", procedureId: "whitening" },
  { title: "Pediatric Dentistry", category: "Kids Care", image: "/art/pediatric-dentistry.jpg", procedureId: "pediatric" },
  { title: "Dentures", category: "Prosthodontics", image: "/art/dentures.jpg", procedureId: "dentures" },
  { title: "Braces & Orthodontics", category: "Orthodontics", image: "/art/braces-orthodontics.jpg", procedureId: "braces" },
];
