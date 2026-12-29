import { CALL_DEVELOPER_DISPLAY, CALL_DEVELOPER_TEL } from "@/lib/brand";

export interface SystemMetricItem {
  id: string;
  title: string;
  description: string;
  accent: string;
}

export const DEVELOPER_CONFIG = {
  kicker: "ENGINEERED WITH ❤️ BY",
  name: "THARAKA DURGA REDDY",
  fullName: "Tharaka Durga Reddy Mopuri",
  shortName: "Tharaka Durga Reddy",
  role: "Lead Full-Stack Software Engineer & System Architect",
  heroImage: "/developer-hero.webp",
  stack: [
    "Python",
    "FastAPI",
    "ReactJS",
    "Next.js",
    "TypeScript",
    "C# / .NET Core",
    "Web Audio API",
    "Framer Motion",
    "Tailwind CSS",
    "Maps API",
    "Microsoft Azure",
  ],
  systemMetrics: [
    {
      id: "sync",
      title: "Live Delivery Sync Engine",
      description: "Real-time order state & audio triggers",
      accent: "from-emerald-500/20 to-cyan-500/10 border-emerald-400/25",
    },
    {
      id: "audio",
      title: "Procedural Web Audio Engine",
      description: "Zero-asset chimes & intro sound effects",
      accent: "from-amber-500/20 to-orange-500/10 border-amber-400/25",
    },
    {
      id: "pricing",
      title: "Location-Based Dynamic Pricing",
      description: "Distance slabs starting at ₹25 + ₹10/km",
      accent: "from-sky-500/20 to-indigo-500/10 border-sky-400/25",
    },
    {
      id: "ledger",
      title: "Silent ₹2 Milestone Ledger",
      description: "Hidden 100-order bonus reserve system",
      accent: "from-fuchsia-500/20 to-rose-500/10 border-fuchsia-400/25",
    },
    {
      id: "spatial",
      title: "Cinematic iOS Spatial UI",
      description: "Glassmorphism, dark mode & tactile springs",
      accent: "from-cyan-500/20 to-blue-500/10 border-cyan-400/25",
    },
    {
      id: "motion",
      title: "60fps Motion Architecture",
      description: "Wood-fire biryani, Kitchen HQ & Scooter sweeps",
      accent: "from-red-500/20 to-amber-500/10 border-red-400/25",
    },
  ] satisfies SystemMetricItem[],
  tagline:
    "Building high-craft, iOS-inspired web apps, real-time food platforms, and custom business automation.",
  ctaPrompt: "Need a modern app or custom system architecture? Let's connect.",
  email: "tharakadurgareddymopuru@gmail.com",
  phoneTel: CALL_DEVELOPER_TEL,
  phoneDisplay: CALL_DEVELOPER_DISPLAY,
  linkedin: "https://www.linkedin.com/in/tharaka-durga-reddy-mopuri-218296286",
  instagram: "https://www.instagram.com/tharaka_durga_",
  inquiryMailto:
    "mailto:tharakadurgareddymopuru@gmail.com?subject=Custom%20App%20Inquiry",
} as const;
