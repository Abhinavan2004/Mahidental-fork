"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Box,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CirclePlay,
  Ellipsis,
  Grid2X2,
  Layers3,
  Menu,
  MessageCircle,
  Play,
  Quote,
  ScanFace,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { categories } from "@/lib/treatments";
import clinical from "@/data/clinical.json";
import { db, Entry, sections, safeUrl } from "@/lib/clinic";
import { CLINIC_INFO } from "@/lib/clinicInfo";
import Hero from "./Hero";
import Dialog from "./Dialog";
const Atlas = dynamic(() => import("./Atlas"), { ssr: false });
const Theatre = dynamic(() => import("./Theatre"), { ssr: false });
const About = dynamic(() => import("./About"));
const Smile = dynamic(() => import("./Smile"));
const Assistant = dynamic(() => import("./Assistant"), { ssr: false });
import { AppointmentForm } from "./care/AppointmentForm";
const featured = [
  { id: "dentures", image: "/art/dentures.webp", label: "Dentures" },
  { id: "whitening", image: "/art/teeth-whitening.webp", label: "Teeth Whitening" },
  { id: "root-canal", image: "/art/root-canal.webp", label: "Root Canal Treatment" },
  { id: "checkup", image: "/art/general-dentistry.webp", label: "General Dentistry" },
];
const routes: Record<string, string> = {
  explorer: "3D dental atlas",
  problems: "Dental problem explorer",
  smile: "Digital smile designer",
  book: "Book an appointment",
  admin: "Dental team workspace",
  assistant: "MAHI AI",
  clinic: "Clinic information",
  about: "About Mahi Dental Care",
};
import { Navbar } from "./studio/Navbar";
import { WhatsAppFloat } from "./studio/WhatsAppFloat";
import { CORE_TREATMENTS } from "@/lib/coreTreatments";
import { Footer } from "./studio/Footer";
import TreatmentCarousel from "./TreatmentCarousel";
import { AssistantLauncher } from "./studio/AssistantLauncher";
export default function Studio() {
  const [route, setRoute] = useState(""),
    [filter, setFilter] = useState(""),
    [category, choose] = useState("All"),
    [entries, load] = useState<Entry[]>([]),
    [doctorPhotoUrl, setDoctorPhotoUrl] = useState(""),
    [establishedYear, setEstablishedYear] = useState("2010"),
    [doctorBio, setDoctorBio] = useState(
      "Every smile deserves gentle, honest care — we take the time to listen, explain, and help you feel at ease.",
    ),
    [doctorPhotoError, setDoctorPhotoError] = useState(false),
    [clinicTab, tab] = useState("about");
  const go = (id: string) => {
    location.hash = id;
  };
  useEffect(() => {
    function sync() {
      const hash = location.hash.slice(1);
      if (hash === "clinic/contact") tab("contact");
      setRoute(
        hash === "treatments" ||
          hash === "overview" ||
          hash === "clinic-section"
          ? ""
          : hash,
      );
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    fetch("/api/clinic-data")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Clinic data request failed (${response.status})`);
        }
        return response.json();
      })
      .then((data) => {
        const photoUrl = data?.settings?.doctorPhotoUrl;
        if (typeof photoUrl === "string") setDoctorPhotoUrl(photoUrl);
        const year = data?.settings?.establishedYear;
        if (typeof year === "string" && year.trim()) setEstablishedYear(year);
        const bio = data?.settings?.doctorBio;
        if (typeof bio === "string" && bio.trim()) setDoctorBio(bio);
      })
      .catch((error: unknown) => {
        console.error("Failed to load doctor photo", error);
        setDoctorPhotoError(true);
      });
  }, []);
  useEffect(() => {
    if (db)
      db.from("content")
        .select("*")
        .eq("published", true)
        .order("title")
        .then((r: any) => load(r.data || []));
  }, [route]);
  const close = () => {
    history.replaceState(null, "", location.pathname + location.search);
    setRoute("");
  };
  const base = route.split("/")[0],
    selected = clinical.procedures.find((p) => p.id === route.split("/")[1]),
    title =
      base === "procedure"
        ? selected?.title || "Treatment library"
        : routes[base];
  const term = filter.trim().toLowerCase();
  const filtered = categories
    .filter((g) => category === "All" || category === g.name)
    .map((g) => ({
      ...g,
      guides: g.guides.filter((p) =>
        (g.name + " " + p.title + " " + p.category)
          .toLowerCase()
          .includes(term),
      ),
    }))
    .filter((g) => g.guides.length);
  const visible = entries.filter((c) => c.section === clinicTab);
  return (
    <>
      <a href="#treatments" className="skip-link">
        Skip to treatments
      </a>
      <Navbar route={route} go={go} />
      <WhatsAppFloat />
      <main>
        <Hero go={go} />
        <TreatmentCarousel
          items={CORE_TREATMENTS}
          onSelect={(procedureId) => go(`procedure/${procedureId}`)}
        />
        <section className="studios wrap">
          <div className="section-head">
            <div>
              <div className="eyebrow lavender">
                <ScanLine size={15} /> INTERACTIVE TOOLS
              </div>
              <h2>
                Explore your smile<span>.</span>
              </h2>
            </div>
          </div>
          <div className="tool-grid">
            {[
              [
                Box,
                "3D dental atlas",
                "Explore all 32 teeth, open the jaw, and inspect the anatomy.",
                "explorer",
              ],
              [
                Activity,
                "Dental problem explorer",
                "Choose a concern, locate teeth by number and open a 3D guide.",
                "problems",
              ],
              [
                ScanFace,
                "Digital smile designer",
                "Try a sample, upload a photo or take one with your camera.",
                "smile",
              ],
            ].map(([Icon, name, blurb, path]) => {
              const I = Icon as typeof Box;
              return (
                <button key={String(path)} onClick={() => go(String(path))}>
                  <I size={27} />
                  <h3>{String(name)}</h3>
                  <p>{String(blurb)}</p>
                  <ChevronRight size={18} />
                </button>
              );
            })}
          </div>
        </section>
        <section
          id="treatment-theatre"
          className="treatment-section"
          aria-labelledby="treatment-theatre-title"
        >
          <div className="wrap">
            <div className="section-head">
              <div>
                <div className="eyebrow lavender">
                  <Layers3 size={16} /> TREATMENT LIBRARY
                </div>
                <h2 id="treatment-theatre-title">
                  3D Treatment Theatre<span>.</span>
                </h2>
              </div>
              <a className="btn pale" href="/treatments">
                <Grid2X2 size={16} />
                View all treatments
              </a>
            </div>
            <div className="treatment-cards">
              {CORE_TREATMENTS.slice(0, 4).map((item) => (
                <button
                  className="treatment-card"
                  key={item.title}
                  onClick={() =>
                    go("procedure/" + (item.procedureId || "checkup"))
                  }
                >
                  <div className="card-image">
                    <img
                      src={item.image || "/art/general-dentistry.webp"}
                      alt={item.title}
                      loading="lazy"
                    />
                    <span>
                      <Box size={12} /> 3D GUIDE
                    </span>
                  </div>
                  <div className="card-info">
                    <div>
                      <small>{item.category}</small>
                      <h3>{item.title}</h3>
                    </div>
                    <i>
                      <Play size={14} fill="currentColor" />
                    </i>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>
      <section
        className="doctor-spotlight"
        aria-labelledby="doctor-spotlight-title"
      >
        <div className="wrap">
          <div
            style={{
              maxWidth: "820px",
              margin: "0 auto",
              display: "flex",
              flexWrap: "wrap",
              gap: "28px",
              alignItems: "center",
              padding: "clamp(16px, 2.5vw, 24px)",
              borderRadius: "20px",
              border: "1px solid #e2dfed",
              background: "#ffffff",
              boxShadow: "0 18px 45px rgba(51, 48, 75, 0.06)",
            }}
          >
            <div
              className="doctor-spotlight-portrait"
              style={{ flex: "0 0 240px", width: "100%", maxWidth: "240px", borderRadius: "16px", margin: "0 auto" }}
            >
              {doctorPhotoUrl ? (
                <img src={doctorPhotoUrl} alt={CLINIC_INFO.doctor.name} />
              ) : (
                <div
                  className="doctor-spotlight-photo-placeholder"
                  role="img"
                  aria-label={
                    doctorPhotoError
                      ? "Doctor photo could not be loaded"
                      : "Doctor photo placeholder"
                  }
                >
                  <UserRound size={76} strokeWidth={1.1} aria-hidden="true" />
                  <span>
                    {doctorPhotoError
                      ? "DOCTOR PHOTO UNAVAILABLE"
                      : "DOCTOR PHOTO PLACEHOLDER"}
                  </span>
                </div>
              )}
            </div>
            <div style={{ flex: "1 1 320px", display: "grid", gap: "12px", textAlign: "left" }}>
              <span className="doctor-spotlight-label">MEET THE DOCTOR</span>
              <h2
                id="doctor-spotlight-title"
                style={{
                  margin: 0,
                  fontSize: "clamp(24px, 3vw, 32px)",
                  fontWeight: 800,
                  color: "#0f172a",
                }}
              >
                {CLINIC_INFO.doctor.name}
              </h2>
              <p style={{ margin: 0, fontSize: "15px", color: "#64748b", fontWeight: 500 }}>
                BDS, RIMS · {CLINIC_INFO.doctor.designation}
              </p>
              <p
                style={{
                  margin: "4px 0 8px",
                  padding: "12px 16px",
                  borderLeft: "3px solid #4c38c2",
                  borderRadius: "0 12px 12px 0",
                  background: "#eef2ff",
                  fontSize: "15.5px",
                  lineHeight: 1.6,
                  color: "#312e81",
                  fontWeight: 500,
                }}
              >
                “{doctorBio}”
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "14px" }}>
                <button
                  type="button"
                  onClick={() => go("book")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px 16px",
                    borderRadius: "10px",
                    border: "none",
                    background: "linear-gradient(135deg, #c2410c 0%, #9a3412 100%)",
                    color: "#ffffff",
                    fontSize: "14px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <CalendarDays size={16} aria-hidden="true" />
                  Book Consultation
                </button>
                <a
                  href="/about"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "10px 16px",
                    borderRadius: "10px",
                    border: "1px solid #fed7aa",
                    background: "#fff7ed",
                    color: "#c2410c",
                    fontSize: "14px",
                    fontWeight: 600,
                    textDecoration: "none",
                  }}
                >
                  More About Dr. Mahendra →
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
      <Footer go={go} />
      <AssistantLauncher onClick={() => go("assistant")} />
      {!!route && title && (
        <Dialog
          key={route}
          title={title}
          close={close}
          wide={[
            "about",
            "procedure",
            "explorer",
            "problems",
            "admin",
            "smile",
          ].includes(base)}
        >
          {base === "procedure" && selected && (
            <Theatre
              key={selected.id}
              procedure={selected}
              go={go}
            />
          )}
          {base === "about" && <About />}
          {(base === "explorer" || base === "problems") && (
            <Atlas
              target={route.split("/")[1]}
              initialSystem={route.endsWith("/universal") ? "Universal" : "FDI"}
              problem={base === "problems"}
              go={go}
            />
          )}
          {base === "smile" && <Smile />}
          {base === "assistant" && (
            <Assistant
              initialTooth={Number(route.split("/")[1])}
              go={go}
              entries={entries}
            />
          )}
          {base === "book" && <AppointmentForm />}
          {base === "admin" && (
            <div className="modal-body" style={{ display: "grid", gap: "12px" }}>
              <p className="fine">
                Sign in to the Mahi Dental Care Admin Dashboard to manage appointments.
              </p>
              <a href="/admin" className="btn book" style={{ justifyContent: "center" }}>
                Open Admin Dashboard
              </a>
            </div>
          )}
          {base === "clinic" && (
            <div className="modal-body">
              <label>
                Clinic directory
                <select value={clinicTab} onChange={(e) => tab(e.target.value)}>
                  {Object.entries(sections).map(([k, n]) => (
                    <option value={k} key={k}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <h3>{sections[clinicTab]}</h3>
              {clinicTab === "about" && (
                <p>
                  Mahi Dental Care in Pileru helps patients explore dental
                  anatomy, understand treatments, and prepare questions for
                  their dentist.
                </p>
              )}
              {clinicTab === "faq" && (
                <>
                  <details>
                    <summary>
                      Can the studio diagnose a dental condition?
                    </summary>
                    <p>
                      The models illustrate general concepts. A dentist needs to
                      examine your teeth to recommend treatment.
                    </p>
                  </details>
                  <details>
                    <summary>How do I book a visit?</summary>
                    <p>
                      Sign in with your email, choose a dentist and an available
                      time, and submit the appointment form. A saved visit
                      appears in your portal.
                    </p>
                  </details>
                </>
              )}
              {clinicTab === "emergency" && (
                <div className="notice urgent">
                  If swelling makes it hard to breathe or swallow, or heavy
                  bleeding will not stop, seek emergency care now. In India,
                  call <a href="tel:112">112</a>. For a knocked-out permanent
                  tooth, severe pain or spreading swelling, contact an urgent
                  dentist today.
                </div>
              )}
              {visible.map((c) => (
                <article className="entry" key={c.id}>
                  <h4>{c.title}</h4>
                  <p>{c.body}</p>
                  {safeUrl(c.url) &&
                    (clinicTab === "gallery" ? (
                      <img
                        className="gallery-photo"
                        src={safeUrl(c.url)}
                        alt={c.title}
                      />
                    ) : (
                      <a href={safeUrl(c.url)} target="_blank" rel="noreferrer">
                        {clinicTab === "contact"
                          ? "Open location in Google Maps"
                          : clinicTab === "tour"
                            ? "Open clinic tour"
                            : "Open resource"}
                      </a>
                    ))}
                </article>
              ))}
              {clinicTab === "contact" && visible.find((c) => c.body) && (
                <iframe
                  title="Clinic location"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="map"
                  src={
                    "https://maps.google.com/maps?output=embed&q=" +
                    encodeURIComponent(visible[0].body)
                  }
                />
              )}
              {!visible.length &&
                !["about", "faq", "emergency"].includes(clinicTab) && (
                  <p className="notice">
                    The clinic has yet to publish{" "}
                    {sections[clinicTab].toLowerCase()}.
                  </p>
                )}
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}
