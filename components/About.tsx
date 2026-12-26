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
      <section className="about-overview" aria-labelledby="about-overview-title">
        <div>
          <span className="about-eyebrow">ABOUT THE HOSPITAL</span>
          <h3 id="about-overview-title">{CLINIC_INFO.name}</h3>
          <p className="about-hospital-type">
            {CLINIC_INFO.category} · Pileru, Andhra Pradesh
          </p>
          <p className="about-copy-placeholder">
            <strong>Hospital story placeholder</strong>
            Lorem ipsum dolor sit amet, consectetur adipiscing elit. Replace
            this sample copy with the hospital&apos;s verified history and
            introduction.
          </p>
        </div>
        <div className="about-facts">
          <article>
            <span>Established</span>
            <strong>{establishedYear}</strong>
          </article>
          <article>
            <span>Experience</span>
            <strong>10+ Years</strong>
          </article>
          <article>
            <span>Location</span>
            <strong>
              <MapPin size={15} />
              Pileru, Andhra Pradesh
            </strong>
          </article>
          <article>
            <span>Doctor&apos;s specialty</span>
            <strong>{CLINIC_INFO.doctor.designation}</strong>
          </article>
        </div>
      </section>

      <section className="about-section" aria-labelledby="about-doctor-title">
        <div className="about-section-heading">
          <span className="about-eyebrow">MEET THE DOCTOR</span>
          <h3 id="about-doctor-title">Doctor profile</h3>
        </div>
        <div className="about-doctor-layout">
          <article className="about-doctor-card">
            <div
              className="about-doctor-portrait"
              role="img"
              aria-label={doctorPhotoUrl ? CLINIC_INFO.doctor.name : "Illustrated doctor portrait placeholder"}
            >
              {doctorPhotoUrl ? (
                <img
                  src={doctorPhotoUrl}
                  alt={CLINIC_INFO.doctor.name}
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }}
                />
              ) : (
                <>
                  <UserRound size={64} strokeWidth={1.2} />
                  <span>DOCTOR PHOTO PLACEHOLDER</span>
                </>
              )}
            </div>
            <h4>{CLINIC_INFO.doctor.name}</h4>
            <p>{CLINIC_INFO.doctor.qualification}</p>
            <strong>{CLINIC_INFO.doctor.designation}</strong>
          </article>
          <blockquote className="about-quote">
            <Quote size={25} aria-hidden="true" />
            <p>
              {doctorBio ||
                "Every smile deserves gentle, honest care — we take the time to listen, explain, and help you feel at ease."}
            </p>
            <cite>{CLINIC_INFO.doctor.name}</cite>
          </blockquote>
        </div>
      </section>

      <section className="about-section" aria-labelledby="about-gallery-title">
        <div className="about-section-heading">
          <span className="about-eyebrow">INSIDE THE CLINIC</span>
          <h3 id="about-gallery-title">Spaces, equipment & care</h3>
        </div>
        <div className="about-gallery">
          {activeImage && !failedImageIds.has(activeImage.id) ? (
            <img
              className="about-gallery-image"
              src={activeImage.imageUrl}
              alt={activeImage.altText || activeImage.title}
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
              <h4>{activeImage?.title || "Hospital spaces"}</h4>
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
                    width: "140px",
                    height: "90px",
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
      </section>

      <section className="about-section" aria-labelledby="about-reviews-title">
        <div className="about-section-heading">
          <span className="about-eyebrow">GOOGLE REVIEWS</span>
          <h3 id="about-reviews-title">Patient reviews on Google</h3>
          <p>
            Read verified patient feedback and share your experience with Mahi
            Dental Care on Google Maps.
          </p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "16px" }}>
          {[
            {
              quote: "I had root canal treatment, good experience. Thank you doctor, painless treatment.",
              source: "Google Review · 5 ★",
            },
            {
              quote: "Good doctor, ambiance is good.",
              source: "Google Review · 5 ★",
            },
          ].map((review) => (
            <div key={review.quote} className="about-review-card">
              <div className="about-rating-placeholder">
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} size={16} aria-hidden="true" />
                ))}
                <span>{review.source}</span>
              </div>
              <p>&ldquo;{review.quote}&rdquo;</p>
            </div>
          ))}
        </div>
        <div style={{ marginTop: "14px" }}>
          <a
            href={CLINIC_INFO.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn book"
            style={{ width: "fit-content" }}
          >
            Read &amp; Leave Google Reviews
          </a>
        </div>
      </section>
    </div>
  );
}
