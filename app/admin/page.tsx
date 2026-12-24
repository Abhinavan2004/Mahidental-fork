"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LogOut,
  Phone,
  RefreshCw,
  Settings,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/studio/WhatsAppIcon";
import {
  browserSessionPersistence,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { getFirebaseAuth, hasFirebaseClientConfig } from "@/lib/firebase/client";
import { buildTelUrl, buildWhatsAppUrl } from "@/lib/clinicInfo";
import { PatientsPanel } from "@/components/admin/PatientsPanel";

type Appointment = {
  id: string;
  appointmentCode?: string;
  patientName: string;
  whatsappNumber: string;
  serviceName: string;
  preferredDate: string;
  preferredTime: string;
  message?: string;
  status: "Pending" | "Confirmed" | "Completed" | "Cancelled";
  patientId?: string;
  visitId?: string;
};

type GalleryItem = {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  publicId?: string;
  altText?: string;
  sortOrder: number;
};

const STATUSES: Appointment["status"][] = [
  "Pending",
  "Confirmed",
  "Completed",
  "Cancelled",
];

async function getRequestError(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "string"
  ) {
    return body.error;
  }
  return `Request failed (HTTP ${response.status})`;
}

const LIGHT_INPUT: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: "10px",
  border: "1px solid #cbd5e1",
  backgroundColor: "#f8fafc",
  color: "#0f172a",
  fontSize: "14px",
  outline: "none",
};

const CARD_STYLE: React.CSSProperties = {
  backgroundColor: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: "16px",
  padding: "20px",
  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
};

type Tab =
  | "Appointments"
  | "Patients"
  | "Gallery"
  | "Doctor Profile"
  | "Clinic Settings";
type ClinicRole = "admin" | "receptionist";

type AdminNotice = {
  message: string;
  kind: "success" | "error" | "info";
};

export default function AdminPage() {
  const pathname = usePathname();
  const router = useRouter();
  const isStaffRoute = pathname?.startsWith("/staff");
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [resetMsg, setResetMsg] = useState("");
  const [tab, setTab] = useState<Tab>("Appointments");
  const [role, setRole] = useState<ClinicRole | null>(null);
  const [checkInAppointment, setCheckInAppointment] = useState<Appointment | null>(null);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // New gallery form
  const [galTitle, setGalTitle] = useState("");
  const [galCategory, setGalCategory] = useState("Clinic");
  const [galFile, setGalFile] = useState<File | null>(null);

  // Doctor & Clinic Settings
  const [doctorName, setDoctorName] = useState("Dr. Jarugumalli Mahendra");
  const [doctorQualification, setDoctorQualification] = useState("BDS, RIMS");
  const [doctorSpecialty, setDoctorSpecialty] = useState("Implantologist");
  const [establishedYear, setEstablishedYear] = useState("");
  const [clinicLocation, setClinicLocation] = useState("Pileru, Andhra Pradesh");
  const [doctorBio, setDoctorBio] = useState(
    "Every smile deserves gentle, honest care — we take the time to listen, explain, and help you feel at ease.",
  );
  const [doctorPhotoUrl, setDoctorPhotoUrl] = useState("");
  const [doctorPhotoFile, setDoctorPhotoFile] = useState<File | null>(null);
  const [clinicPhone1, setClinicPhone1] = useState("+91 81213 29450");
  const [clinicPhone2, setClinicPhone2] = useState("+91 63000 69849");
  const [clinicHours, setClinicHours] = useState("Daily, 9:00 AM–9:00 PM");
  const [clinicAddress, setClinicAddress] = useState(
    "Reddy Colony / opposite Bus Stand, LBS Road / Pileru Main Road, Pileru, Andhra Pradesh – 517214",
  );
  const [editingDoctor, setEditingDoctor] = useState(false);
  const [editingSettings, setEditingSettings] = useState(false);
  const [notice, setNotice] = useState<AdminNotice | null>(null);
  const [pendingGalleryDelete, setPendingGalleryDelete] =
    useState<GalleryItem | null>(null);
  const [deletingGallery, setDeletingGallery] = useState(false);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  const configured = hasFirebaseClientConfig();
  const showNotice = (
    message: string,
    kind: AdminNotice["kind"] = "info",
  ) => setNotice({ message, kind });

  useEffect(() => {
    if (!configured) return;
    const auth = getFirebaseAuth();
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setRole(null);
        setCheckInAppointment(null);
      }
      if (u) void loadAll(u);
    });
  }, [configured]);

  useEffect(() => {
    if (!notice || notice.kind !== "success") return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (pendingGalleryDelete && dialog && !dialog.open) dialog.showModal();
    if (!pendingGalleryDelete && dialog?.open) dialog.close();
  }, [pendingGalleryDelete]);

  // Auto-logout after 30 minutes of inactivity
  useEffect(() => {
    if (!user) return;
    const IDLE_MS = 30 * 60 * 1000;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void signOut(getFirebaseAuth());
        setAuthError("Signed out due to inactivity.");
      }, IDLE_MS);
    };
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [user]);

  async function loadAll(u: User, preserveTab = false) {
    setLoading(true);
    try {
      const token = await u.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      const sessionRes = await fetch("/api/admin/session", { headers });
      if (!sessionRes.ok) {
        await signOut(getFirebaseAuth());
        setAuthError("This account does not have active clinic staff access.");
        return;
      }
      const session = await sessionRes.json();
      const staffRole = session.role as ClinicRole;
      if (staffRole === "receptionist" && !isStaffRoute) {
        router.replace("/staff");
        return;
      }
      if (staffRole === "admin" && isStaffRoute) {
        router.replace("/admin");
        return;
      }
      setRole(staffRole);
      if (staffRole === "receptionist" && !preserveTab) setTab("Appointments");

      const apptRes = await fetch("/api/appointments", { headers });
      if (apptRes.status === 401) {
        await signOut(getFirebaseAuth());
        setAuthError("Session expired. Please sign in again.");
        return;
      }
      if (apptRes.ok) {
        const d = await apptRes.json();
        setAppointments(d.appointments || []);
      } else {
        showNotice("Failed to load appointment requests.", "error");
      }

      if (staffRole === "admin") {
        const [galRes, setRes] = await Promise.all([
          fetch("/api/admin/data?collection=gallery", { headers }),
          fetch("/api/admin/data?collection=clinicSettings", { headers }),
        ]);
        if ([galRes, setRes].some((response) => response.status === 401)) {
          await signOut(getFirebaseAuth());
          setAuthError("Session expired. Please sign in again.");
          return;
        }
        if (galRes.ok) {
          const d = await galRes.json();
          setGallery(d.items || []);
        }
        if (setRes.ok) {
          const d = await setRes.json();
          const cfg = (d.items || []).find((i: { id: string }) => i.id === "main");
          if (cfg) {
            if (cfg.doctorName) setDoctorName(cfg.doctorName);
            if (cfg.doctorQualification) setDoctorQualification(cfg.doctorQualification);
            if (cfg.doctorSpecialty) setDoctorSpecialty(cfg.doctorSpecialty);
            if (cfg.establishedYear) setEstablishedYear(cfg.establishedYear);
            if (cfg.clinicLocation) setClinicLocation(cfg.clinicLocation);
            if (cfg.doctorBio) setDoctorBio(cfg.doctorBio);
            if (cfg.doctorPhotoUrl) setDoctorPhotoUrl(cfg.doctorPhotoUrl);
            if (cfg.phone1) setClinicPhone1(cfg.phone1);
            if (cfg.phone2) setClinicPhone2(cfg.phone2);
            if (cfg.workingHours) setClinicHours(cfg.workingHours);
            if (cfg.address) setClinicAddress(cfg.address);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    if (!user || refreshing) return;
    setRefreshing(true);
    try {
      if (tab === "Patients") {
        setRefreshKey((k) => k + 1);
      } else if (tab === "Appointments") {
        await reloadAppointments();
      } else if (tab === "Gallery") {
        const token = await user.getIdToken();
        const res = await fetch("/api/admin/data?collection=gallery", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Failed to refresh gallery");
        const d = await res.json();
        setGallery(d.items || []);
      } else {
        const token = await user.getIdToken();
        const res = await fetch("/api/admin/data?collection=clinicSettings", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error("Failed to refresh settings");
        const d = await res.json();
        const cfg = (d.items || []).find((i: { id: string }) => i.id === "main");
        if (cfg) {
          if (cfg.doctorName) setDoctorName(cfg.doctorName);
          if (cfg.doctorQualification) setDoctorQualification(cfg.doctorQualification);
          if (cfg.doctorSpecialty) setDoctorSpecialty(cfg.doctorSpecialty);
          if (cfg.establishedYear) setEstablishedYear(cfg.establishedYear);
          if (cfg.clinicLocation) setClinicLocation(cfg.clinicLocation);
          if (cfg.doctorBio) setDoctorBio(cfg.doctorBio);
          if (cfg.doctorPhotoUrl) setDoctorPhotoUrl(cfg.doctorPhotoUrl);
          if (cfg.phone1) setClinicPhone1(cfg.phone1);
          if (cfg.phone2) setClinicPhone2(cfg.phone2);
          if (cfg.workingHours) setClinicHours(cfg.workingHours);
          if (cfg.address) setClinicAddress(cfg.address);
        }
      }
      showNotice(`${tab} refreshed.`, "success");
    } catch {
      showNotice("Could not refresh records.", "error");
    } finally {
      setRefreshing(false);
    }
  }

  async function reloadAppointments() {
    if (!user) return;
    const token = await user.getIdToken();
    const response = await fetch("/api/appointments", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      showNotice("Could not refresh appointments.", "error");
      return;
    }
    const data = await response.json();
    setAppointments(data.appointments || []);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setResetMsg("");
    try {
      const auth = getFirebaseAuth();
      await setPersistence(auth, browserSessionPersistence);
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setAuthError("Could not sign in. Check your email and password.");
    }
  }

  async function handleForgotPassword() {
    setAuthError("");
    setResetMsg("");
    if (!email.trim()) {
      setAuthError("Enter your admin email first.");
      return;
    }
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
      setResetMsg("If that email is registered, a password reset link has been sent.");
    } catch {
      setAuthError("Could not send reset email. Please try again.");
    }
  }

  async function updateStatus(id: string, status: Appointment["status"]) {
    if (!user) return;
    const token = await user.getIdToken();
    const res = await fetch("/api/appointments", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status } : a)),
      );
    }
  }

  async function addGalleryImage(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !galFile || !galTitle.trim()) return;
    showNotice("Uploading image...");
    const token = await user.getIdToken();
    const form = new FormData();
    form.append("file", galFile);
    form.append("folder", "mahidental-care/gallery");

    const up = await fetch("/api/admin/upload", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (!up.ok) {
      showNotice(`Image upload failed: ${await getRequestError(up)}`, "error");
      return;
    }
    const { url, publicId } = await up.json();
    const res = await fetch("/api/admin/data", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        collection: "gallery",
        data: {
          title: galTitle.trim(),
          category: galCategory,
          imageUrl: url,
          publicId,
          altText: galTitle.trim(),
          sortOrder: gallery.length + 1,
        },
      }),
    });
    if (res.ok) {
      setGalTitle("");
      setGalFile(null);
      showNotice("Image saved.", "success");
      void loadAll(user);
    }
  }

  async function replaceGalleryImage(item: GalleryItem, file: File) {
    if (!user) return;
    showNotice(`Replacing "${item.title}"...`, "info");
    try {
      const token = await user.getIdToken();
      const form = new FormData();
      form.append("file", file);
      form.append("folder", "mahidental-care/gallery");

      const up = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!up.ok) {
        showNotice(`Image replacement failed: ${await getRequestError(up)}`, "error");
        return;
      }
      const { url, publicId } = await up.json();
      const res = await fetch("/api/admin/data", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          collection: "gallery",
          id: item.id,
          data: {
            title: item.title,
            category: item.category,
            imageUrl: url,
            publicId,
            altText: item.altText || item.title,
            sortOrder: item.sortOrder,
          },
        }),
      });
      if (res.ok) {
        showNotice(`"${item.title}" replaced.`, "success");
        void loadAll(user);
      } else {
        showNotice("Failed to update gallery item.", "error");
      }
    } catch {
      showNotice("Image replacement failed.", "error");
    }
  }

  async function deleteItem(
    id: string,
    publicId?: string,
  ): Promise<boolean> {
    if (!user) return false;
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/data", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ collection: "gallery", id, publicId }),
      });
      if (!res.ok) {
        showNotice(
          `Failed to delete image: ${await getRequestError(res)}`,
          "error",
        );
        return false;
      }
      void loadAll(user);
      return true;
    } catch (error) {
      console.error("Failed to delete gallery image", error);
      showNotice(
        "Failed to delete image. Please try again.",
        "error",
      );
      return false;
    }
  }

  async function confirmGalleryDelete() {
    if (!pendingGalleryDelete || deletingGallery) return;
    setDeletingGallery(true);
    const deleted = await deleteItem(
      pendingGalleryDelete.id,
      pendingGalleryDelete.publicId,
    );
    setDeletingGallery(false);
    setPendingGalleryDelete(null);
    if (deleted) showNotice("Image deleted.", "success");
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const token = await user.getIdToken();
    let photoUrl = doctorPhotoUrl;

    if (doctorPhotoFile) {
      showNotice("Uploading doctor photo...");
      const form = new FormData();
      form.append("file", doctorPhotoFile);
      form.append("folder", "mahidental-care/doctor");
      const up = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      if (!up.ok) {
        showNotice(
          `Doctor photo upload failed: ${await getRequestError(up)}`,
          "error",
        );
        return;
      }
      const uploaded = await up.json();
      photoUrl = uploaded.url;
      setDoctorPhotoUrl(photoUrl);
      setDoctorPhotoFile(null);
    }

    const res = await fetch("/api/admin/data", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        collection: "clinicSettings",
        id: "main",
        data: {
          doctorName,
          doctorQualification,
          doctorSpecialty,
          establishedYear,
          clinicLocation,
          doctorBio,
          doctorPhotoUrl: photoUrl,
          phone1: clinicPhone1,
          phone2: clinicPhone2,
          workingHours: clinicHours,
          address: clinicAddress,
        },
      }),
    });
    if (res.ok) {
      showNotice("Saved successfully.", "success");
      setEditingDoctor(false);
      setEditingSettings(false);
    } else {
      showNotice("Failed to save settings.", "error");
    }
  }

  if (!configured) {
    return (
      <main
        style={{
          minHeight: "100vh",
          backgroundColor: "#060919",
          color: "#ffffff",
          display: "grid",
          placeItems: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "440px",
            backgroundColor: "#0e132b",
            border: "1px solid rgba(255, 255, 255, 0.12)",
            borderRadius: "16px",
            padding: "32px",
            display: "grid",
            gap: "12px",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "22px" }}>Admin Dashboard</h1>
          <p style={{ margin: 0, fontSize: "14px", opacity: 0.8 }}>
            Configure Firebase environment variables in .env.local to enable admin sign-in.
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main
        style={{
          minHeight: "100vh",
          backgroundColor: "#060919",
          color: "#ffffff",
          display: "grid",
          placeItems: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "420px",
            backgroundColor: "#0e132b",
            border: "1px solid rgba(255, 255, 255, 0.12)",
            borderRadius: "16px",
            padding: "36px 32px",
            boxShadow: "0 24px 48px rgba(0, 0, 0, 0.45)",
            display: "grid",
            gap: "24px",
          }}
        >
          <div style={{ display: "grid", gap: "6px", textAlign: "center" }}>
            <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
              <img src="/mahi-logo.png?v=2" alt="" width={28} height={28} style={{ borderRadius: "50%" }} />
              <span style={{ fontSize: "18px", fontWeight: 700, letterSpacing: "0.02em" }}>
                MAHIDENTAL CARE
              </span>
            </div>
            <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 600 }}>
              {isStaffRoute ? "Clinic Staff Sign In" : "Admin Sign In"}
            </h1>
            <p style={{ margin: 0, fontSize: "13px", opacity: 0.7 }}>
              Authorized clinic staff only
            </p>
          </div>

          <form onSubmit={handleLogin} style={{ display: "grid", gap: "16px" }}>
            <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 500 }}>
              <span>Email</span>
              <input
                type="email"
                required
                placeholder="admin@mahidentalcare.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{
                  width: "100%",
                  padding: "11px 14px",
                  borderRadius: "10px",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  backgroundColor: "#141a38",
                  color: "#ffffff",
                  fontSize: "14px",
                  outline: "none",
                }}
              />
            </label>
            <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 500 }}>
              <span>Password</span>
              <div style={{ position: "relative" }}>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "11px 42px 11px 14px",
                    borderRadius: "10px",
                    border: "1px solid rgba(255, 255, 255, 0.16)",
                    backgroundColor: "#141a38",
                    color: "#ffffff",
                    fontSize: "14px",
                    outline: "none",
                  }}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((v) => !v)}
                  style={{
                    position: "absolute",
                    right: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: 0,
                    color: "rgba(255, 255, 255, 0.7)",
                    cursor: "pointer",
                    display: "inline-flex",
                    padding: "4px",
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <button
              type="button"
              onClick={handleForgotPassword}
              style={{
                background: "none",
                border: 0,
                color: "#818cf8",
                fontSize: "13px",
                textAlign: "right",
                cursor: "pointer",
                padding: 0,
              }}
            >
              Forgot password?
            </button>
            {resetMsg && (
              <p style={{ margin: 0, color: "#34d399", fontSize: "13px", textAlign: "center" }}>
                {resetMsg}
              </p>
            )}
            {authError && (
              <p style={{ margin: 0, color: "#f87171", fontSize: "13px", textAlign: "center" }}>
                {authError}
              </p>
            )}
            <button
              type="submit"
              className="btn book"
              style={{ width: "100%", justifyContent: "center", padding: "12px 16px", marginTop: "4px" }}
            >
              Sign In
            </button>
          </form>
        </div>
      </main>
    );
  }

  const visible = appointments.filter((a) => {
    if (statusFilter !== "All" && a.status !== statusFilter) return false;
    if (dateFilter && a.preferredDate !== dateFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        a.patientName.toLowerCase().includes(q) ||
        a.whatsappNumber.toLowerCase().includes(q) ||
        a.serviceName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const counts = {
    total: appointments.length,
    pending: appointments.filter((a) => a.status === "Pending").length,
    confirmed: appointments.filter((a) => a.status === "Confirmed").length,
    completed: appointments.filter((a) => a.status === "Completed").length,
    cancelled: appointments.filter((a) => a.status === "Cancelled").length,
  };

  return (
    <div className="admin-layout">
      {/* Left Sidebar */}
      <aside
        className="admin-sidebar"
        style={{
          backgroundColor: "#ffffff",
          borderRight: "1px solid #e2e8f0",
          padding: "24px 16px",
          display: "flex",
          flexDirection: "column",
          gap: "24px",
        }}
      >
        <div style={{ display: "grid", gap: "24px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "0 8px" }}>
            <img src="/mahi-logo.png?v=2" alt="" width={26} height={26} style={{ borderRadius: "50%" }} />
            <span style={{ fontWeight: 700, fontSize: "15px", color: "#0f172a" }}>
              MAHI DENTAL
            </span>
          </div>

          <div style={{ display: "grid", gap: "6px" }}>
            <div
              style={{
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: "#94a3b8",
                padding: "0 12px 4px",
                textTransform: "uppercase",
              }}
            >
              Clinic
            </div>
            {(
              role === "receptionist"
                ? ([
                  ["Appointments", CalendarDays],
                  ["Patients", UsersRound],
                ] as const)
                : ([
                  ["Appointments", CalendarDays],
                  ["Patients", UsersRound],
                  ["Gallery", ImageIcon],
                  ["Doctor Profile", UserRound],
                  ["Clinic Settings", Settings],
                ] as const)
            ).map(([t, Icon]) => {
              const active = tab === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "10px 14px",
                    borderRadius: "9999px",
                    border: 0,
                    cursor: "pointer",
                    fontSize: "14px",
                    fontWeight: active ? 600 : 500,
                    backgroundColor: active ? "#eeecfb" : "transparent",
                    color: active ? "#5b46d9" : "#475569",
                    textAlign: "left",
                  }}
                >
                  <Icon size={17} />
                  <span>{t}</span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main
        className={`admin-main${tab === "Appointments" ? " admin-main-appointments" : ""}`}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: "24px", fontWeight: 700, color: "#0f172a" }}>
              Mahi Dental Care — {role === "receptionist" ? "Reception" : "Admin"}
            </h1>
            <div style={{ fontSize: "13px", color: "#64748b", marginTop: "2px" }}>
              Signed in as {user.email}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={refreshing || loading}
              onClick={() => void handleRefresh()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 16px",
                borderRadius: "10px",
                border: "1px solid #cbd5e1",
                backgroundColor: "#ffffff",
                color: "#334155",
                cursor: refreshing || loading ? "not-allowed" : "pointer",
                fontSize: "14px",
                fontWeight: 600,
                opacity: refreshing || loading ? 0.7 : 1,
              }}
            >
              <RefreshCw size={16} />
              {refreshing ? "Refreshing…" : "Refresh"}
            </button>
            <button
              type="button"
              onClick={() => signOut(getFirebaseAuth())}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 16px",
                borderRadius: "10px",
                border: 0,
                backgroundColor: "#dc2626",
                color: "#ffffff",
                cursor: "pointer",
                fontSize: "14px",
                fontWeight: 600,
              }}
            >
              <LogOut size={16} />
              Sign Out
            </button>
          </div>
        </div>

        {/* KPI Summary Card (Appointments only) */}
        {tab === "Appointments" && (
          <div
            style={{
              ...CARD_STYLE,
              padding: "12px 18px",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
              gap: "12px",
            }}
          >
            {[
              ["Total Requests", counts.total, "#5b46d9"],
              ["Pending", counts.pending, "#d97706"],
              ["Confirmed", counts.confirmed, "#3b82f6"],
              ["Completed", counts.completed, "#10b981"],
              ["Cancelled", counts.cancelled, "#64748b"],
            ].map(([label, val, color]) => (
              <div key={String(label)}>
                <div style={{ fontSize: "12px", color: "#64748b" }}>{label}</div>
                <div style={{ fontSize: "20px", fontWeight: 700, color: String(color), marginTop: "2px" }}>
                  {val}
                </div>
              </div>
            ))}
          </div>
        )}

        {notice && (
          <div
            role={notice.kind === "error" ? "alert" : "status"}
            aria-live={notice.kind === "error" ? "assertive" : "polite"}
            style={{
              ...CARD_STYLE,
              padding: "12px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              fontSize: "14px",
              fontWeight: 500,
              backgroundColor:
                notice.kind === "success"
                  ? "#f0fdf4"
                  : notice.kind === "error"
                    ? "#fef2f2"
                    : "#eff6ff",
              borderColor:
                notice.kind === "success"
                  ? "#bbf7d0"
                  : notice.kind === "error"
                    ? "#fecaca"
                    : "#bfdbfe",
              color:
                notice.kind === "success"
                  ? "#166534"
                  : notice.kind === "error"
                    ? "#b91c1c"
                    : "#1d4ed8",
            }}
          >
            <span>{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
              style={{
                display: "inline-grid",
                placeItems: "center",
                flexShrink: 0,
                width: "28px",
                height: "28px",
                border: 0,
                borderRadius: "7px",
                background: "transparent",
                color: "inherit",
                cursor: "pointer",
              }}
            >
              <X size={17} />
            </button>
          </div>
        )}

        {tab === "Patients" && role && (
          <PatientsPanel
            user={user}
            canManageStaff={role === "admin"}
            appointment={checkInAppointment}
            refreshKey={refreshKey}
            onAppointmentHandled={() => {
              setCheckInAppointment(null);
              void reloadAppointments();
            }}
          />
        )}

        {tab === "Appointments" && (
          <div
            className="admin-appointments-panel"
            style={{ ...CARD_STYLE, display: "grid", gap: "16px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
              <strong style={{ fontSize: "16px" }}>Appointment Requests</strong>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                <input
                  type="search"
                  placeholder="Search name, phone, service..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ ...LIGHT_INPUT, width: "210px", backgroundColor: "#ffffff" }}
                />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  style={{ ...LIGHT_INPUT, width: "auto", backgroundColor: "#ffffff" }}
                />
                {["All", ...STATUSES].map((s) => {
                  const active = statusFilter === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatusFilter(s)}
                      style={{
                        padding: "6px 14px",
                        borderRadius: "9999px",
                        border: active ? "1px solid #5b46d9" : "1px solid #cbd5e1",
                        backgroundColor: active ? "#5b46d9" : "#ffffff",
                        color: active ? "#ffffff" : "#475569",
                        fontSize: "13px",
                        fontWeight: 500,
                        cursor: "pointer",
                      }}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>

            {loading ? (
              <p style={{ color: "#64748b", margin: 0 }}>Loading appointments...</p>
            ) : visible.length === 0 ? (
              <p style={{ color: "#64748b", margin: 0 }}>No appointments found.</p>
            ) : (
              <div
                className="admin-requests-list"
                style={{
                  maxHeight: "min(70vh, 470px)",
                  overflow: "auto",
                  border: "1px solid #cbd5e1",
                  borderRadius: "8px",
                  backgroundColor: "#ffffff",
                }}
              >
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", textAlign: "left" }}>
                  <thead>
                    <tr
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 2,
                        backgroundColor: "#5b46d9",
                        color: "#ffffff",
                        fontSize: "12px",
                        fontWeight: 700,
                      }}
                    >
                      <th style={{ padding: "9px 10px", border: "1px solid #4c38c2", width: "52px", textAlign: "center" }}>S.No</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Patient Name</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>WhatsApp</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Service</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Date</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Time</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Enquiry Note</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Status</th>
                      <th style={{ padding: "9px 12px", border: "1px solid #4c38c2" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((a, idx) => (
                      <tr
                        key={a.id}
                        style={{ backgroundColor: "#ffffff" }}
                      >
                        <td style={{ padding: "8px 10px", border: "1px solid #cbd5e1", textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                          {idx + 1}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", fontWeight: 600, color: "#0f172a" }}>
                          <div>{a.patientName}</div>
                          {a.appointmentCode && (
                            <small style={{ display: "block", marginTop: "3px", color: "#64748b", fontWeight: 500 }}>
                              Appointment ID {a.appointmentCode}
                            </small>
                          )}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#334155" }}>
                          {a.whatsappNumber}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#334155" }}>
                          {a.serviceName}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#334155", whiteSpace: "nowrap" }}>
                          {a.preferredDate}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#334155", whiteSpace: "nowrap" }}>
                          {a.preferredTime || "Anytime"}
                        </td>
                        <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", color: "#475569" }}>
                          {a.message ? a.message : "—"}
                        </td>
                        <td style={{ padding: "6px 10px", border: "1px solid #cbd5e1" }}>
                          <select
                            style={{
                              ...LIGHT_INPUT,
                              width: "auto",
                              padding: "5px 10px",
                              fontSize: "12px",
                              fontWeight: 600,
                              borderRadius: "9999px",
                              backgroundColor:
                                a.status === "Completed"
                                  ? "#dcfce7"
                                  : a.status === "Confirmed"
                                    ? "#cffafe"
                                    : a.status === "Cancelled"
                                      ? "#fee2e2"
                                      : "#eeecfb",
                              color:
                                a.status === "Completed"
                                  ? "#166534"
                                  : a.status === "Confirmed"
                                    ? "#0e7490"
                                    : a.status === "Cancelled"
                                      ? "#991b1b"
                                      : "#5b46d9",
                            }}
                            value={a.status}
                            onChange={(e) =>
                              updateStatus(a.id, e.target.value as Appointment["status"])
                            }
                          >
                            {STATUSES.map((s) => (
                              <option
                                key={s}
                                value={s}
                                style={{ backgroundColor: "#ffffff", color: "#0f172a" }}
                              >
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: "6px 10px", border: "1px solid #cbd5e1" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "nowrap" }}>
                            {a.status !== "Cancelled" &&
                              a.status !== "Completed" &&
                              !a.visitId && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCheckInAppointment(a);
                                    setTab("Patients");
                                  }}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    padding: "5px 10px",
                                    borderRadius: "6px",
                                    border: 0,
                                    backgroundColor: "#5b46d9",
                                    color: "#ffffff",
                                    fontSize: "12px",
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  <UsersRound size={12} />
                                  Check in
                                </button>
                              )}
                            <a
                              href={buildTelUrl(a.whatsappNumber)}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "5px 10px",
                                borderRadius: "6px",
                                border: "1px solid #15803d",
                                backgroundColor: "#16a34a",
                                color: "#ffffff",
                                fontSize: "12px",
                                fontWeight: 600,
                                textDecoration: "none",
                                whiteSpace: "nowrap",
                              }}
                            >
                              <Phone size={12} />
                              Call
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === "Gallery" && (
          <div style={{ display: "grid", gap: "20px" }}>
            <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "#0f172a" }}>
              Hospital Gallery
            </h2>
            <form onSubmit={addGalleryImage} className="form-grid" style={{ ...CARD_STYLE, maxWidth: "720px", gap: "14px" }}>
              <label style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Title</span>
                <input
                  style={LIGHT_INPUT}
                  placeholder="e.g., Clinic Reception"
                  value={galTitle}
                  onChange={(e) => setGalTitle(e.target.value)}
                  required
                />
              </label>
              <label style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Image (JPEG/PNG/WebP, max 5 MB)</span>
                <input
                  style={LIGHT_INPUT}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                  onChange={(e) => setGalFile(e.target.files?.[0] || null)}
                />
              </label>
              <button
                type="submit"
                style={{
                  padding: "10px 18px",
                  borderRadius: "9999px",
                  border: 0,
                  backgroundColor: "#5b46d9",
                  color: "#ffffff",
                  fontWeight: 600,
                  cursor: "pointer",
                  gridColumn: "1 / -1",
                  justifySelf: "center",
                  minWidth: "180px",
                }}
              >
                Upload &amp; Save
              </button>
            </form>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "14px" }}>
              {gallery.map((g) => (
                <div key={g.id} style={{ ...CARD_STYLE, padding: "12px", display: "grid", gap: "8px" }}>
                  <img
                    src={g.imageUrl}
                    alt={g.altText || g.title}
                    style={{ width: "100%", height: "120px", objectFit: "cover", borderRadius: "8px" }}
                  />
                  <strong style={{ fontSize: "14px" }}>{g.title}</strong>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <label
                      style={{
                        flex: 1,
                        textAlign: "center",
                        padding: "6px 10px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        backgroundColor: "#f8fafc",
                        color: "#0f172a",
                        cursor: "pointer",
                        fontSize: "13px",
                        fontWeight: 500,
                      }}
                    >
                      Replace
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void replaceGalleryImage(g, f);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setPendingGalleryDelete(g)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        border: "1px solid #fecaca",
                        backgroundColor: "#fef2f2",
                        color: "#dc2626",
                        cursor: "pointer",
                        fontSize: "13px",
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "Doctor Profile" && (
          !editingDoctor ? (
            <div style={{ ...CARD_STYLE, maxWidth: "600px", display: "grid", gap: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ fontSize: "16px" }}>
                  {doctorName} ({doctorQualification})
                </strong>
                <button
                  type="button"
                  onClick={() => setEditingDoctor(true)}
                  style={{
                    padding: "7px 16px",
                    borderRadius: "9999px",
                    border: "1px solid #5b46d9",
                    backgroundColor: "#eeecfb",
                    color: "#5b46d9",
                    fontWeight: 600,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  Edit
                </button>
              </div>
              {doctorPhotoUrl && (
                <img
                  src={doctorPhotoUrl}
                  alt={doctorName}
                  style={{ width: "96px", height: "96px", objectFit: "cover", borderRadius: "12px" }}
                />
              )}
              <div style={{ display: "grid", gap: "8px", fontSize: "14px", color: "#334155" }}>
                <div><strong>Doctor&apos;s specialty:</strong> {doctorSpecialty}</div>
                <div><strong>Established:</strong> {establishedYear || "2010"}</div>
                <div><strong>Location:</strong> {clinicLocation}</div>
              </div>
              <div style={{ fontSize: "14px", color: "#475569", lineHeight: 1.6 }}>
                {doctorBio || "No biography added yet. Click Edit to add details."}
              </div>
            </div>
          ) : (
            <form onSubmit={saveSettings} className="form-grid" style={{ ...CARD_STYLE, maxWidth: "600px" }}>
              <label className="span2" style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Doctor Photo ({doctorName})</span>
                {doctorPhotoUrl && (
                  <img
                    src={doctorPhotoUrl}
                    alt={doctorName}
                    style={{ width: "96px", height: "96px", objectFit: "cover", borderRadius: "12px" }}
                  />
                )}
                <input
                  style={LIGHT_INPUT}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setDoctorPhotoFile(e.target.files?.[0] || null)}
                />
              </label>
              <label style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Doctor Name</span>
                <input
                  style={LIGHT_INPUT}
                  placeholder="Dr. Jarugumalli Mahendra"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                />
              </label>
              <label style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Qualification</span>
                <input
                  style={LIGHT_INPUT}
                  placeholder="BDS, RIMS"
                  value={doctorQualification}
                  onChange={(e) => setDoctorQualification(e.target.value)}
                />
              </label>
              <label style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Doctor&apos;s specialty</span>
                <input
                  style={LIGHT_INPUT}
                  placeholder="Implantologist"
                  value={doctorSpecialty}
                  onChange={(e) => setDoctorSpecialty(e.target.value)}
                />
              </label>
              <label style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Established</span>
                <input
                  style={LIGHT_INPUT}
                  placeholder="2010"
                  value={establishedYear}
                  onChange={(e) => setEstablishedYear(e.target.value)}
                />
              </label>
              <label className="span2" style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Location</span>
                <input
                  style={LIGHT_INPUT}
                  placeholder="Pileru, Andhra Pradesh"
                  value={clinicLocation}
                  onChange={(e) => setClinicLocation(e.target.value)}
                />
              </label>
              <label className="span2" style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Doctor Biography</span>
                <textarea
                  style={LIGHT_INPUT}
                  rows={4}
                  placeholder="Enter verified biography for Dr. Jarugumalli Mahendra..."
                  value={doctorBio}
                  onChange={(e) => setDoctorBio(e.target.value)}
                />
              </label>
              <div className="span2" style={{ display: "flex", gap: "10px" }}>
                <button
                  type="submit"
                  style={{
                    padding: "10px 18px",
                    borderRadius: "9999px",
                    border: 0,
                    backgroundColor: "#5b46d9",
                    color: "#ffffff",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Save Doctor Profile
                </button>
                <button
                  type="button"
                  onClick={() => setEditingDoctor(false)}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "9999px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    color: "#475569",
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )
        )}

        {tab === "Clinic Settings" && (
          !editingSettings ? (
            <div style={{ ...CARD_STYLE, maxWidth: "600px", display: "grid", gap: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong style={{ fontSize: "16px" }}>Clinic Contact &amp; Hours</strong>
                <button
                  type="button"
                  onClick={() => setEditingSettings(true)}
                  style={{
                    padding: "7px 16px",
                    borderRadius: "9999px",
                    border: "1px solid #5b46d9",
                    backgroundColor: "#eeecfb",
                    color: "#5b46d9",
                    fontWeight: 600,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  Edit
                </button>
              </div>
              <div style={{ display: "grid", gap: "8px", fontSize: "14px", color: "#334155" }}>
                <div><strong>Phone 1:</strong> {clinicPhone1}</div>
                <div><strong>Phone 2:</strong> {clinicPhone2}</div>
                <div><strong>Working Hours:</strong> {clinicHours}</div>
                <div><strong>Address:</strong> {clinicAddress}</div>
              </div>
            </div>
          ) : (
            <form onSubmit={saveSettings} className="form-grid" style={{ ...CARD_STYLE, maxWidth: "600px" }}>
              <label style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Phone 1</span>
                <input
                  style={LIGHT_INPUT}
                  placeholder="+91 81213 29450"
                  value={clinicPhone1}
                  onChange={(e) => setClinicPhone1(e.target.value)}
                />
              </label>
              <label style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Phone 2</span>
                <input
                  style={LIGHT_INPUT}
                  placeholder="+91 63000 69849"
                  value={clinicPhone2}
                  onChange={(e) => setClinicPhone2(e.target.value)}
                />
              </label>
              <label className="span2" style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Working Hours</span>
                <input
                  style={LIGHT_INPUT}
                  placeholder="Daily, 9:00 AM–9:00 PM"
                  value={clinicHours}
                  onChange={(e) => setClinicHours(e.target.value)}
                />
              </label>
              <label className="span2" style={{ display: "grid", gap: "6px", fontSize: "13px", color: "#334155" }}>
                <span>Clinic Address</span>
                <textarea
                  style={LIGHT_INPUT}
                  rows={2}
                  placeholder="Reddy Colony / opposite Bus Stand, LBS Road, Pileru..."
                  value={clinicAddress}
                  onChange={(e) => setClinicAddress(e.target.value)}
                />
              </label>
              <div className="span2" style={{ display: "flex", gap: "10px" }}>
                <button
                  type="submit"
                  style={{
                    padding: "10px 18px",
                    borderRadius: "9999px",
                    border: 0,
                    backgroundColor: "#5b46d9",
                    color: "#ffffff",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Save Clinic Settings
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSettings(false)}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "9999px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    color: "#475569",
                    fontWeight: 500,
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          )
        )}
      </main>
      <dialog
        ref={deleteDialogRef}
        className="admin-delete-dialog"
        aria-labelledby="gallery-delete-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!deletingGallery) setPendingGalleryDelete(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget && !deletingGallery) {
            setPendingGalleryDelete(null);
          }
        }}
      >
        <h2 id="gallery-delete-title">Delete this image?</h2>
        <p>
          &ldquo;{pendingGalleryDelete?.title}&rdquo; and its linked
          image will be permanently deleted. This cannot be undone.
        </p>
        <div className="admin-delete-actions">
          <button
            type="button"
            disabled={deletingGallery}
            onClick={() => setPendingGalleryDelete(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="admin-delete-confirm"
            disabled={deletingGallery}
            onClick={() => void confirmGalleryDelete()}
          >
            {deletingGallery ? "Deleting…" : "Delete"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
