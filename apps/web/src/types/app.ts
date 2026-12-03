export type {
  ApiErrorDetail,
  ApiErrorPayload,
  ApiErrorResponse,
  ApiResponse,
  ApiSuccessResponse,
  DatabaseConnectionState,
  DatabaseHealthData,
  HealthCheckData,
  PaginatedResult,
  PaginationMeta,
  PaginationQuery,
  ServiceHealthStatus,
} from "@skillsphere/shared-types";

export interface PlatformPillar {
  title: string;
  description: string;
  accent: "violet" | "blue" | "teal";
}

export type CourseLevel = "Beginner" | "Intermediate" | "Advanced";
export type CourseFormat = "Recorded" | "Live Cohort" | "Hybrid";

export interface CourseCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  courseCount: number;
  accent: "violet" | "blue" | "teal";
  iconName: "brain" | "code" | "palette" | "cloud" | "briefcase" | "globe" | "shield" | "barChart";
}

export interface DemoCourse {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  categorySlug: string;
  categoryName: string;
  instructorName: string;
  instructorRole: string;
  level: CourseLevel;
  format: CourseFormat;
  durationHours: number;
  lessonsCount: number;
  rating: number;
  reviewsCount: number;
  priceUsd: number; // 0 represents a Free course
  language: string;
  featured?: boolean;
  tags: string[];
  syllabusPreview: string[];
  thumbnailTheme: "violet" | "blue" | "teal" | "indigo";
}

export interface PricingTier {
  id: string;
  name: string;
  audience: string;
  badge?: string;
  monthlyPriceInr: number | null; // null = Custom / Institution
  annualMonthlyPriceInr: number | null;
  description: string;
  ctaLabel: string;
  ctaTo: string;
  highlighted?: boolean;
  features: string[];
}

export interface FaqItem {
  id: string;
  category: "General" | "Learners" | "AI Learning" | "Teachers & Institutions" | "Pricing";
  question: string;
  answer: string;
}
