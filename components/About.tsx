"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Quote,
  ScanLine,
  Star,
  UserRound,
} from "lucide-react";
import { CLINIC_INFO } from "@/lib/clinicInfo";

type ClinicGalleryImage = {
  id: string;
  title: string;
  imageUrl: string;
  category?: string;
  altText?: string;
  sortOrder?: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isClinicGalleryImage(value: unknown): value is ClinicGalleryImage {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.imageUrl === "string" &&
    (value.category === undefined || typeof value.category === "string") &&
    (value.altText === undefined || typeof value.altText === "string") &&
    (value.sortOrder === undefined || typeof value.sortOrder === "number")
  );
}

const DEFAULT_CLINIC_TITLES = [
  "Modern Dental Operatory",
  "Digital Diagnostics & Care Suite",
  "Sterilization & Hygiene Lab",
  "Comfortable Patient Lounge",
];

function formatGalleryTitle(
  image: ClinicGalleryImage | undefined,
  index: number,
): string {
  if (!image) return "Hospital Spaces";
  const raw = image.title.trim();
  const isGeneric =
    !raw ||
    /^(clinic[\s_-]*)?(image|img|photo|pic|doctor(\s+image)?)[\s_-]*\d*$/i.test(
      raw,
    );
  if (!isGeneric) return raw;
  if (image.category?.toLowerCase() === "doctor") {
    return "Dr. Jarugumalli Mahendra — Chief Implantologist";
  }
  return DEFAULT_CLINIC_TITLES[index % DEFAULT_CLINIC_TITLES.length];
}

const reviewPlaceholders = ["01", "02", "03"];

export default function About() {
  const [doctorPhotoUrl, setDoctorPhotoUrl] = useState("");
  const [doctorBio, setDoctorBio] = useState("");
  const [establishedYear, setEstablishedYear] = useState("2010");
  const [galleryImages, setGalleryImages] = useState<ClinicGalleryImage[]>([]);
  const [galleryError, setGalleryError] = useState(false);
  const [failedImageIds, setFailedImageIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    fetch("/api/clinic-data")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Clinic data request failed (${response.status})`);
        }
        return (await response.json()) as unknown;
      })
      .then((data: unknown) => {
        if (!isRecord(data)) {
          throw new Error("Clinic data response is invalid");
        }

        if (isRecord(data.settings)) {
          if (typeof data.settings.doctorPhotoUrl === "string") {
            setDoctorPhotoUrl(data.settings.doctorPhotoUrl);
          }
          if (typeof data.settings.doctorBio === "string") {
            setDoctorBio(data.settings.doctorBio);
          }
          if (
            (typeof data.settings.establishedYear === "string" ||
              typeof data.settings.establishedYear === "number") &&
            String(data.settings.establishedYear).trim()
          ) {
            setEstablishedYear(String(data.settings.establishedYear));
          }
        }
        if (!Array.isArray(data.gallery)) {
          throw new Error("Clinic gallery response is invalid");
        }

        const images = data.gallery.filter(isClinicGalleryImage).sort(
          (a, b) =>
            (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
            a.title.localeCompare(b.title),
        );
        setGalleryImages(images);
      })
      .catch((error: unknown) => {
        console.error("Failed to load clinic gallery", error);
        setGalleryError(true);
      });
  }, []);
  const [activeSlide, setActiveSlide] = useState(0);
  const activeImage = galleryImages[activeSlide];

  function moveSlide(direction: number) {
    if (!galleryImages.length) return;
    setActiveSlide(
      (current) =>
        (current + direction + galleryImages.length) % galleryImages.length,
    );
  }

  return (
    <div className="modal-body about-content">
      <section
        className="about-overview"
        aria-labelledby="about-overview-title"
        style={{
          padding: "28px 32px",
          background: "#ffffff",
          borderRadius: "20px",
          border: "1px solid #e2e8f0",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
          display: "grid",
          gridTemplateColumns: "1fr",
          gap: "22px",
        }}
      >
        <div className="about-overview-grid" style={{ alignItems: "center" }}>
          <div style={{ display: "grid", gap: "10px", alignContent: "start" }}>
            <span
              className="about-eyebrow"
              style={{
                width: "fit-content",
                padding: "4px 12px",
                borderRadius: "9999px",
                background: "#fff7ed",
                color: "#4f46e5",
                fontSize: "11px",
                fontWeight: 700,
              }}
            >
              ABOUT THE HOSPITAL
            </span>
            <h3 id="about-overview-title" style={{ margin: 0 }}>{CLINIC_INFO.name}</h3>
            <p className="about-hospital-type" style={{ margin: 0 }}>
              {CLINIC_INFO.category} · Pileru, Andhra Pradesh
            </p>
            <p className="about-copy-placeholder" style={{ margin: "4px 0 6px" }}>
              Providing comprehensive, gentle dental care in Pileru since{" "}
              {establishedYear} — led by <strong>{CLINIC_INFO.doctor.name}</strong> (
              {CLINIC_INFO.doctor.qualification}, {CLINIC_INFO.doctor.designation}
              ) with modern diagnostics and personalized treatment plans.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", margin: "2px 0 6px" }}>
              {["3D Diagnostics", "Implant Center", "Family Dental Care", "Emergency Care"].map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#334155",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    padding: "4px 10px",
                    borderRadius: "9999px",
                  }}
                >
                  ✓ {tag}
                </span>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
              <a
                href="/#book"
                className="btn book"
                style={{ width: "fit-content" }}
              >
                Book an Appointment
              </a>
            </div>
          </div>

          <div
            style={{
              position: "relative",
              borderRadius: "18px",
              overflow: "hidden",
              minHeight: "280px",
              maxHeight: "320px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 10px 28px rgba(15, 23, 42, 0.08)",
              background: "#0f172a",
            }}
          >
            <img
              src={doctorPhotoUrl || "/images/doctor-mahendra.webp"}
              alt={CLINIC_INFO.doctor.name}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "top",
                display: "block",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(to top, rgba(15, 23, 42, 0.9) 0%, rgba(15, 23, 42, 0.35) 45%, transparent 75%)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-end",
                alignItems: "center",
                textAlign: "center",
                padding: "16px 18px",
                gap: "3px",
              }}
            >
              <strong style={{ fontSize: "16px", color: "#ffffff", letterSpacing: "0.01em" }}>
                {CLINIC_INFO.doctor.name}
              </strong>
              <span style={{ fontSize: "12.5px", color: "#c7d2fe", fontWeight: 600 }}>
                {CLINIC_INFO.doctor.qualification} · {CLINIC_INFO.doctor.designation}
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
            gap: "12px",
            paddingTop: "16px",
            borderTop: "1px solid #e2e8f0",
          }}
        >
          {[
            { label: "Established", value: establishedYear, bg: "#f5f3ff", border: "#ddd6fe", accent: "#5b21b6" },
            { label: "Experience", value: "10+ Years", bg: "#fffbeb", border: "#fde68a", accent: "#b45309" },
            { label: "Location", value: "Pileru, AP", bg: "#eff6ff", border: "#bfdbfe", accent: "#1d4ed8" },
            { label: "Specialty", value: CLINIC_INFO.doctor.designation, bg: "#ecfeff", border: "#a5f3fc", accent: "#0e7490" },
            { label: "Timings", value: "9 AM – 9 PM", bg: "#f0fdf4", border: "#bbf7d0", accent: "#15803d" },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                display: "grid",
                gap: "3px",
                padding: "10px 12px",
                borderRadius: "14px",
                background: item.bg,
                border: `1px solid ${item.border}`,
              }}
            >
              <span style={{ fontSize: "11px", color: item.accent, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em" }}>
                {item.label}
              </span>
              <strong style={{ fontSize: "14px", color: "#0f172a" }}>{item.value}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="about-section" aria-labelledby="about-gallery-title">
        <div className="about-section-heading">
          <span className="about-eyebrow">CLINIC TOUR &amp; STANDARDS</span>
          <h3 id="about-gallery-title">Spaces, Equipment &amp; Care</h3>
          <p>
            A look inside our dental facility in Pileru — built for patient
            comfort, gentle care, and clean clinical hygiene.
          </p>
        </div>
        <div className="about-overview-grid" style={{ alignItems: "stretch" }}>
          <div className="about-gallery">
          {activeImage && !failedImageIds.has(activeImage.id) ? (
            <img
              className="about-gallery-image"
              src={activeImage.imageUrl}
              alt={activeImage.altText || activeImage.title}
              style={{ maxHeight: "240px", objectFit: "cover" }}
              onError={() =>
                setFailedImageIds((current) => new Set(current).add(activeImage.id))
              }
            />
          ) : (
            <div
              className="about-gallery-art about-art-hospital"
              role="img"
              aria-label={
                activeImage
                  ? `${activeImage.title} image could not be loaded`
                  : "Illustrated clinic image placeholder"
              }
            >
              <Building2 size={62} strokeWidth={1.2} />
              <span>
                {activeImage
                  ? "IMAGE COULD NOT BE LOADED"
                  : "ILLUSTRATED IMAGE PLACEHOLDER"}
              </span>
            </div>
          )}
          <div className="about-gallery-caption">
            <div>
              <h4>{formatGalleryTitle(activeImage, activeSlide)}</h4>
              <p>
                {activeImage?.category ||
                  (galleryError
                    ? "Unable to load clinic photos. Please try again later."
                    : "Upload Clinic, Doctor, or Treatment photos in Admin → Gallery to display them here.")}
              </p>
              <span>
                {activeImage
                  ? `Image ${activeSlide + 1} of ${galleryImages.length}`
                  : galleryError
                    ? "Gallery unavailable"
                    : "No gallery images uploaded yet"}
              </span>
            </div>
            {galleryImages.length > 1 && (
              <div className="about-gallery-controls">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Previous gallery image"
                  onClick={() => moveSlide(-1)}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Next gallery image"
                  onClick={() => moveSlide(1)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </div>
          {galleryImages.length > 1 && (
            <div
              style={{
                display: "flex",
                gap: "12px",
                overflowX: "auto",
                padding: "8px 2px 4px",
                scrollSnapType: "x mandatory",
              }}
              aria-label="Scrollable clinic images"
            >
              {galleryImages.map((image, index) => (
                <button
                  type="button"
                  key={image.id}
                  onClick={() => setActiveSlide(index)}
                  style={{
                    flex: "0 0 auto",
                    width: "90px",
                    height: "56px",
                    padding: 0,
                    borderRadius: "10px",
                    overflow: "hidden",
                    border:
                      index === activeSlide
                        ? "2px solid #5b46d9"
                        : "1px solid rgba(255,255,255,0.14)",
                    cursor: "pointer",
                    scrollSnapAlign: "start",
                    background: "none",
                  }}
                >
                  <img
                    src={image.imageUrl}
                    alt={image.altText || image.title}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
        <aside
          style={{
            background: "#ffffff",
            borderRadius: "18px",
            border: "1px solid #e2e8f0",
            padding: "22px 24px",
            display: "grid",
            gap: "12px",
            height: "100%",
            alignContent: "space-evenly",
            boxShadow: "0 8px 24px rgba(15, 23, 42, 0.04)",
          }}
        >
          <strong style={{ fontSize: "16px", color: "#0f172a" }}>
            Facility Highlights &amp; Standards
          </strong>
          {[
            {
              title: "Modern Dental Operatories",
              desc: "Ergonomic dental chairs with calm lighting and patient-first comfort.",
            },
            {
              title: "Digital Diagnostics",
              desc: "High-precision imaging and digital planning for accurate treatments.",
            },
            {
              title: "Strict Sterilization",
              desc: "Multi-step autoclave sterilization and hygienic clinical protocols.",
            },
            {
              title: "Comfortable Patient Lounge",
              desc: "Clean, welcoming waiting area for families and senior patients.",
            },
          ].map((item) => (
            <div
              key={item.title}
              style={{
                display: "grid",
                gap: "3px",
                padding: "10px 12px",
                borderRadius: "12px",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
              }}
            >
              <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>{item.title}</strong>
              <span style={{ fontSize: "12.5px", color: "#64748b", lineHeight: 1.45 }}>
                {item.desc}
              </span>
            </div>
          ))}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", paddingTop: "4px", fontSize: "12px", fontWeight: 600, color: "#16a34a" }}>
            <span>✓ Sterile Clinical Protocols</span>
            <span>✓ Patient-First Comfort</span>
            <span>✓ Personalized Consultation</span>
          </div>
        </aside>
        </div>
      </section>

      <section className="about-section" aria-labelledby="about-reviews-title">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          <div className="about-section-heading">
            <span className="about-eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
              </svg>
              GOOGLE REVIEWS
            </span>
            <h3 id="about-reviews-title">Patient Reviews on Google</h3>
            <p>
              Read verified patient feedback and share your experience with Mahi
              Dental Care in Pileru.
            </p>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "9px 14px",
                borderRadius: "10px",
                border: "1px solid #e2e8f0",
                background: "#ffffff",
                fontSize: "13px",
                fontWeight: 700,
                color: "#0f172a",
              }}
            >
              <span>4.8</span>
              <span style={{ color: "#f59e0b", letterSpacing: "1px" }}>★★★★★</span>
              <span style={{ color: "#64748b", fontWeight: 500 }}>(37 Reviews)</span>
            </div>
            <a
              href={CLINIC_INFO.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "9px 16px",
                borderRadius: "10px",
                border: "1px solid #c2410c",
                background: "linear-gradient(135deg, #c2410c 0%, #9a3412 100%)",
                color: "#ffffff",
                fontSize: "13px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Write a Review ★
            </a>
          </div>
        </div>
        <div className="reviews-marquee-wrap">
          <div className="reviews-marquee-track">
            {[0, 1].flatMap((copy) =>
              [
                {
                  initials: "BB",
                  bg: "#ede9fe",
                  fg: "#5b21b6",
                  name: "Bavitha bavitha",
                  meta: "2 months ago",
                  quote:
                    "Had a great experience at Mahi Dental Care. They provide the best dental treatment at very reasonable and affordable rates. The doctors and staff are friendly and professional.",
                },
                {
                  initials: "SK",
                  bg: "#dbeafe",
                  fg: "#1e40af",
                  name: "Subhash K",
                  meta: "2 months ago",
                  quote:
                    "Very good experience with Dr. Mahendra sir for my root canal treatment. Treatment was smooth, painless and handled with great care. Highly recommended.",
                },
                {
                  initials: "VT",
                  bg: "#fee2e2",
                  fg: "#991b1b",
                  name: "Vishvadhar Talekar",
                  meta: "2 months ago",
                  quote:
                    "Treatment is good, painless extraction done by doctor. Comparatively other clinics cheaper and quality treatment. Doctor every time smiley face.",
                },
                {
                  initials: "SR",
                  bg: "#e0f2fe",
                  fg: "#0369a1",
                  name: "Sairam dharmendraReddy",
                  meta: "2 months ago",
                  quote:
                    "I have fixed implants there, good and quality treatment with affordable prices. Thank you Dr. Mahendra sir, well explained with good treatment.",
                },
                {
                  initials: "CM",
                  bg: "#dcfce7",
                  fg: "#166534",
                  name: "Chinnaraju Mohan",
                  meta: "Local Guide · 2 months ago",
                  quote:
                    "Very neat place and good treatment. Doctor talks with patients very nice. I had extraction and fixed teeth fixing there. Good and affordable prices.",
                },
                {
                  initials: "SA",
                  bg: "#ccfbf1",
                  fg: "#0f766e",
                  name: "Shaikasifa Asifa",
                  meta: "2 months ago",
                  quote:
                    "Doctor is good, patient friendly. Hospital atmosphere is nice, staff is friendly. Painless ga tooth teesaru naku, thank you sir.",
                },
                {
                  initials: "SK",
                  bg: "#f3e8ff",
                  fg: "#6b21a8",
                  name: "Sudhakar K",
                  meta: "2 months ago",
                  quote:
                    "Doctor is good, treatment great. I had dental filling there, low prices with good quality.",
                },
                {
                  initials: "BJ",
                  bg: "#fef3c7",
                  fg: "#92400e",
                  name: "Bhushan Jp",
                  meta: "2 months ago",
                  quote:
                    "Best dental hospital in and around with affordable prices. Nice place, doctor caring is good. Strongly suggested.",
                },
              ].map((review, idx) => (
                <div
                  key={`${copy}-${idx}`}
                  className="about-review-card"
                  style={{
                    minWidth: "290px",
                    maxWidth: "310px",
                    flexShrink: 0,
                    background: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "16px",
                    padding: "18px 20px",
                    boxShadow: "0 6px 18px rgba(15, 23, 42, 0.04)",
                    display: "grid",
                    gap: "10px",
                    alignContent: "space-between",
                  }}
                >
                  <div style={{ display: "grid", gap: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span
                          style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "50%",
                            background: review.bg,
                            color: review.fg,
                            fontWeight: 700,
                            fontSize: "13px",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          {review.initials}
                        </span>
                        <div style={{ display: "grid", gap: "1px" }}>
                          <strong style={{ fontSize: "13.5px", color: "#0f172a" }}>{review.name}</strong>
                          <span style={{ fontSize: "11.5px", color: "#64748b" }}>{review.meta}</span>
                        </div>
                      </div>
                      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
                        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                      </svg>
                    </div>
                    <div className="about-rating-placeholder">
                      {Array.from({ length: 5 }, (_, index) => (
                        <Star key={index} size={15} aria-hidden="true" />
                      ))}
                    </div>
                    <p style={{ margin: 0, fontSize: "13.5px", color: "#334155", lineHeight: 1.55 }}>
                      &ldquo;{review.quote}&rdquo;
                    </p>
                  </div>
                  <span style={{ fontSize: "12px", color: "#16a34a", fontWeight: 600 }}>
                    ✓ Verified Patient
                  </span>
                </div>
              )),
            )}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "center", marginTop: "8px" }}>
          <a
            href={CLINIC_INFO.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "10px 18px",
              borderRadius: "10px",
              border: "1px solid #fed7aa",
              background: "#fff7ed",
              color: "#c2410c",
              fontSize: "14px",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            Read All Reviews on Google ↗
          </a>
        </div>
      </section>
    </div>
  );
}
