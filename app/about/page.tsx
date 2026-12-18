"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/studio/Navbar";
import { Footer } from "@/components/studio/Footer";
import { WhatsAppFloat } from "@/components/studio/WhatsAppFloat";
import { AssistantLauncher } from "@/components/studio/AssistantLauncher";
import About from "@/components/About";
import Dialog from "@/components/Dialog";
import { AppointmentForm } from "@/components/care/AppointmentForm";

const Atlas = dynamic(() => import("@/components/Atlas"), { ssr: false });
const Assistant = dynamic(() => import("@/components/Assistant"), { ssr: false });

export default function AboutPage() {
  const [bookOpen, setBookOpen] = useState(false);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  function go(id: string) {
    if (id === "book") {
      setAssistantOpen(false);
      setBookOpen(true);
      return;
    }
    if (id === "explorer") {
      setAssistantOpen(false);
      setExplorerOpen(true);
      return;
    }
    if (id === "assistant") {
      setAssistantOpen(true);
      return;
    }
    if (id === "admin") {
      window.location.href = "/admin";
      return;
    }
    setAssistantOpen(false);
    window.location.href = "/#" + id;
  }

  return (
    <>
      <Navbar route="about" go={go} />
      <WhatsAppFloat />
      <AssistantLauncher onClick={() => setAssistantOpen(true)} />
      <main style={{ paddingTop: "24px" }}>
        <div className="wrap">
          <About />
        </div>
      </main>
      <Footer go={go} />

      {bookOpen && (
        <Dialog title="Book an appointment" close={() => setBookOpen(false)}>
          <AppointmentForm />
        </Dialog>
      )}
      {explorerOpen && (
        <Dialog title="3D Explorer" close={() => setExplorerOpen(false)} wide>
          <Atlas
            problem={false}
            initialSystem="FDI"
            go={go}
          />
        </Dialog>
      )}
      {assistantOpen && (
        <Dialog title="Ask MAHI AI" close={() => setAssistantOpen(false)}>
          <Assistant go={go} entries={[]} initialTooth={0} />
        </Dialog>
      )}
    </>
  );
}
