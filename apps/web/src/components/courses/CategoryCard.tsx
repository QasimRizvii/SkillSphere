import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Briefcase,
  Cloud,
  Code2,
  Globe2,
  Palette,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import type { CourseCategory } from "@/types/app";

const ICON_MAP = {
  brain: BrainCircuit,
  code: Code2,
  palette: Palette,
  cloud: Cloud,
  briefcase: Briefcase,
  globe: Globe2,
  shield: ShieldCheck,
  barChart: BarChart3,
} as const;

const ACCENT_CLASSES = {
  violet: "bg-brand-primary/10 text-brand-primary",
  blue: "bg-brand-secondary/10 text-brand-secondary",
  teal: "bg-brand-accent/10 text-teal-700",
} as const;

interface CategoryCardProps {
  category: CourseCategory;
}

export function CategoryCard({ category }: CategoryCardProps) {
  const Icon = ICON_MAP[category.iconName];

  return (
    <Link
      to={`/courses?category=${category.slug}`}
      className="group block h-full rounded-2xl focus:outline-none"
    >
      <Card interactive className="h-full">
        <CardContent className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3">
            <div
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${ACCENT_CLASSES[category.accent]}`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-text-secondary">
              {category.courseCount} demo courses
            </span>
          </div>

          <h3 className="mt-4 text-base font-bold text-text-main transition group-hover:text-brand-primary">
            {category.name}
          </h3>
          <p className="mt-1.5 flex-1 text-sm leading-relaxed text-text-secondary">
            {category.description}
          </p>

          <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary">
            Explore category
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}
