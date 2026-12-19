"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { Eye, EyeOff } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase/client";

function ResetPasswordForm() {
  const params = useSearchParams();
  const oobCode = params?.get("oobCode") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<"verifying" | "ready" | "done" | "error">(
    oobCode ? "verifying" : "error",
  );
  const [error, setError] = useState(
    oobCode ? "" : "Invalid or missing password reset link.",
  );

  useEffect(() => {
    if (!oobCode) return;
    verifyPasswordResetCode(getFirebaseAuth(), oobCode)
      .then((userEmail) => {
        setEmail(userEmail);
        setStatus("ready");
      })
      .catch(() => {
        setError("This reset link has expired or already been used.");
        setStatus("error");
      });
  }, [oobCode]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await confirmPasswordReset(getFirebaseAuth(), oobCode, password);
      setStatus("done");
    } catch {
      setError("Could not update password. Use at least 6 characters.");
    }
  }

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
          gap: "20px",
        }}
      >
        <div style={{ display: "grid", gap: "6px", textAlign: "center" }}>
          <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
            <img src="/mahi-logo.png" alt="" width={28} height={28} style={{ borderRadius: "50%" }} />
            <span style={{ fontSize: "18px", fontWeight: 700, letterSpacing: "0.02em" }}>
              MAHIDENTAL CARE
            </span>
          </div>
          <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 600 }}>
            Reset Password
          </h1>
          {email && (
            <p style={{ margin: 0, fontSize: "13px", opacity: 0.75 }}>
              for {email}
            </p>
          )}
        </div>

        {status === "verifying" && (
          <p style={{ margin: 0, textAlign: "center", fontSize: "14px", opacity: 0.8 }}>
            Verifying reset link...
          </p>
        )}

        {status === "error" && (
          <div style={{ display: "grid", gap: "14px", textAlign: "center" }}>
            <p style={{ margin: 0, color: "#f87171", fontSize: "14px" }}>{error}</p>
            <a href="/admin" className="btn book" style={{ justifyContent: "center" }}>
              Back to Admin Sign-In
            </a>
          </div>
        )}

        {status === "done" && (
          <div style={{ display: "grid", gap: "14px", textAlign: "center" }}>
            <p style={{ margin: 0, color: "#34d399", fontSize: "14px" }}>
              Password updated successfully.
            </p>
            <a href="/admin" className="btn book" style={{ justifyContent: "center" }}>
              Sign In to Admin
            </a>
          </div>
        )}

        {status === "ready" && (
          <form onSubmit={handleSubmit} style={{ display: "grid", gap: "16px" }}>
            <label style={{ display: "grid", gap: "6px", fontSize: "13px", fontWeight: 500 }}>
              <span>New password</span>
              <div style={{ position: "relative" }}>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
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
            {error && (
              <p style={{ margin: 0, color: "#f87171", fontSize: "13px", textAlign: "center" }}>
                {error}
              </p>
            )}
            <button
              type="submit"
              className="btn book"
              style={{ width: "100%", justifyContent: "center", padding: "12px 16px" }}
            >
              Save New Password
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
