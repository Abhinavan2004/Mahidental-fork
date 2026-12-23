"use client";

export function AssistantLauncher({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="assistant-logo-launch"
      aria-label="Open Ask MAHI AI"
      onClick={onClick}
    >
      <img src="/mahi-ai-orbit.webp?v=2" alt="" />
    </button>
  );
}
