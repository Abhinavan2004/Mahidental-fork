"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  AudioLines,
  Box,
  Layers3,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Play,
  Hand,
  ChevronRight,
  Maximize2,
} from "lucide-react";
import gsap from "gsap";
import clinical from "@/data/clinical.json";
const Scene = dynamic(() => import("./DentalScene"), { ssr: false });
export default function Hero({ go }: { go: (id: string) => void }) {
  const panel = useRef<HTMLDivElement>(null),
    tooth = useRef<HTMLDivElement>(null);
  const [intro, setIntro] = useState(false),
    [expanded, expand] = useState(false),
    [active, setActive] = useState(false),
    [section, cut] = useState(false),
    [angle, turn] = useState(0),
    [key, reset] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let introTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!sessionStorage.getItem("mahi-intro") && !location.hash) {
        setIntro(true);
        sessionStorage.setItem("mahi-intro", "1");
        introTimer = setTimeout(() => setIntro(false), 1200);
      }
    } catch {}
    const anim = gsap.to(tooth.current, {
      y: -6,
      rotation: 1,
      duration: 3.4,
      ease: "sine.inOut",
      yoyo: true,
      repeat: -1,
    });
    let interacted = false;
    function scroll() {
      const h = panel.current?.getBoundingClientRect().height || 450;
      const y = window.scrollY;
      if (y > 55 && y < 1.45 * h) {
        interacted = true;
        setActive(true);
        turn((y / h) * 1.6);
        cut(y / h > 0.37);
      } else if (interacted && y <= 5) {
        cut(false);
        setActive(false);
        interacted = false;
      }
    }
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      clearTimeout(introTimer);
      anim.kill();
      window.removeEventListener("scroll", scroll);
    };
  }, []);
  const activate = () => setActive(true);
  const showLayer = () => {
    setActive(true);
    cut((x) => !x);
  };
  return (
    <>
      {intro && (
        <div className="opening" aria-label="Opening dental animation">
          <div className="opening-orbit" />
          <img src="/art/hero.webp" alt="Floating three-dimensional molar" />
          <button onClick={() => setIntro(false)}>Skip intro</button>
        </div>
      )}
      <section id="overview" className="hero">
        <div className="hero-inner wrap">
          <div className="hero-copy">
            <h1>
              Your Smile.
              <br />
              <span style={{ color: "#f97316", background: "none", WebkitTextFillColor: "#f97316" }}>
                Our Precision.
              </span>
            </h1>
            <p>
              Explore the anatomy of your smile and experience modern dental
              care in immersive 3D.
            </p>
            <div className="hero-actions">
              <button
                className="btn primary"
                onClick={() => go("explorer")}
                style={{
                  background: "linear-gradient(135deg, #c2410c 0%, #9a3412 100%)",
                  color: "#ffffff",
                  borderColor: "#c2410c",
                }}
              >
                <ScanLine size={19} />
                Explore Your Teeth
              </button>
              <a href="#treatments" className="btn ghost">
                <Layers3 size={18} />
                View Treatments
              </a>
            </div>
            <button
              className="theatre-shortcut"
              onClick={() => go("procedure/root-canal")}
            >
              <span>
                <Play size={12} fill="currentColor" />
              </span>
              Experience 3D Dental Surgery <ChevronRight size={14} />
            </button>
          </div>
          <div
            ref={panel}
            className={"specimen " + (expanded ? "expanded-model" : "")}
          >
            <div className="viewer-grid" />
            <div className="viewer-top">
              <span>
                <Box size={15} /> ANATOMY VIEWER
              </span>
              <span className="mode-pill">
                <i /> 3D MODEL
              </span>
            </div>
            <div className="orbital o1" />
            <div className="orbital o2" />
            <div className="orbital o3" />
            <i className="spark sp1">+</i>
            <i className="spark sp2">+</i>
            <div className="hero-model" onPointerDownCapture={activate}>
              <Scene
                key={key}
                mode="hero"
                tooth={16}
                section={section}
                rotation={angle}
                paused={!active}
              />
              {!active && (
                <div
                  className="hero-poster hero-logo-stage"
                  ref={tooth}
                  aria-label="Mahi Dental Care 3D emblem"
                >
                  <div className="hero-logo-medallion">
                    <img
                      src="/mahi-hero-logo.webp?v=3"
                      alt="Mahi Dental Care"
                      fetchPriority="high"
                    />
                  </div>
                  <span className="hero-orbit-icon hi-1" title="3D Diagnostics">
                    <ScanLine size={15} />
                  </span>
                  <span className="hero-orbit-icon hi-2" title="Aesthetic Care">
                    <Sparkles size={15} />
                  </span>
                  <span className="hero-orbit-icon hi-3" title="Clinical Safety">
                    <ShieldCheck size={15} />
                  </span>
                  <span className="hero-orbit-icon hi-4" title="3D Anatomy">
                    <Layers3 size={15} />
                  </span>
                  <span className="hero-orbit-icon hi-5" title="Precision Care">
                    <Activity size={15} />
                  </span>
                </div>
              )}
            </div>
            {active && (
              <>
                <button className="annotation anno-one" onClick={showLayer}>
                  {section ? "Dentin" : "Enamel"}
                  <i />
                </button>
                <button className="annotation anno-two" onClick={showLayer}>
                  <i />
                  {section ? "Pulp & nerves" : "Root"}
                </button>
              </>
            )}
            <div className="viewer-bottom">
              <span>
                <Hand size={13} /> {active ? "Drag to rotate" : "Scroll or drag for 3D"}
              </span>
              <div>
                <button
                  title="Toggle cross-section"
                  aria-label="Toggle tooth cross-section"
                  aria-pressed={section}
                  onClick={showLayer}
                >
                  <Layers3 size={15} />
                </button>
                <button
                  title="Reset view"
                  aria-label="Reset molar view"
                  onClick={() => {
                    reset(key + 1);
                    cut(false);
                    turn(0);
                    setActive(false);
                  }}
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  title="Full-screen molar"
                  aria-label="Toggle full-screen molar"
                  onClick={async () => {
                    setActive(true);
                    if (expanded) {
                      expand(false);
                      return;
                    }
                    if (document.fullscreenElement) {
                      await document.exitFullscreen();
                      return;
                    }
                    try {
                      await panel.current!.requestFullscreen();
                    } catch {
                      expand(true);
                    }
                  }}
                >
                  <Maximize2 size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="hero-foot wrap">
          <span>
            <span className="orbit-symbol">◎</span> 360° Anatomy
          </span>
          <i />
          <span>
            <Box />
            32 Permanent Teeth
          </span>
          <i />
          <span>
            <AudioLines />
            Treatment Guides
          </span>
        </div>
      </section>
    </>
  );
}
