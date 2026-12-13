import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  Briefcase,
  Camera,
  Cloud,
  Code2,
  Compass,
  Database,
  Gamepad2,
  Globe,
  HeartPulse,
  Megaphone,
  Palette,
  Shield,
  Sigma,
  Smartphone,
  TrendingUp,
} from "lucide-react";

const EXACT_ICON_MAP: Record<string, LucideIcon> = {
  Brain: BrainCircuit,
  BrainCircuit,
  Code: Code2,
  Code2,
  Globe,
  Database,
  BarChart3,
  Shield,
  Cloud,
  Palette,
  Briefcase,
  Megaphone,
  TrendingUp,
  Compass,
  Smartphone,
  Gamepad2,
  Sigma,
  Camera,
  HeartPulse,
  BookOpen,
};

export function resolveCategoryIcon(iconName?: string | null, slugOrName = ""): LucideIcon {
  if (iconName && EXACT_ICON_MAP[iconName]) {
    return EXACT_ICON_MAP[iconName]!;
  }
  const key = slugOrName.toLowerCase();
  if (key.includes("ai") || key.includes("machine") || key.includes("intelligence")) {
    return BrainCircuit;
  }
  if (key.includes("web")) return Globe;
  if (key.includes("program") || key.includes("software") || key.includes("dev")) return Code2;
  if (key.includes("data") || key.includes("analytics")) return BarChart3;
  if (key.includes("database")) return Database;
  if (key.includes("cyber") || key.includes("security")) return Shield;
  if (key.includes("cloud") || key.includes("devops")) return Cloud;
  if (key.includes("design") || key.includes("ui") || key.includes("ux")) return Palette;
  if (key.includes("business") || key.includes("entrepreneur")) return Briefcase;
  if (key.includes("market")) return Megaphone;
  if (key.includes("personal") || key.includes("growth")) return TrendingUp;
  if (key.includes("career")) return Compass;
  if (key.includes("mobile")) return Smartphone;
  if (key.includes("game")) return Gamepad2;
  if (key.includes("math") || key.includes("science")) return Sigma;
  if (key.includes("photo")) return Camera;
  if (key.includes("health") || key.includes("fitness")) return HeartPulse;
  return BookOpen;
}
