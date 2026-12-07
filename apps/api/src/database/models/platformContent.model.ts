import type { PlatformCmsContentDto } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export const DEFAULT_PLATFORM_CMS_CONTENT: PlatformCmsContentDto = {
  heroEyebrow: "Global AI Learning & Teaching Platform",
  heroTitle: "Learn Anything. Teach Everything. Grow Everywhere.",
  heroSubtitle:
    "Learn at your own pace with structured video courses, scheduled live classes with vetted instructors, and an AI study assistant grounded in your lesson syllabus—or apply from the same account to publish and monetize courses globally.",
  heroPrimaryCtaLabel: "Explore Courses",
  heroSecondaryCtaLabel: "Start Learning Free",
  noticeBannerEnabled: false,
  noticeBannerText: "",
  pricingNote:
    "All free published courses include full syllabus access, quizzes, and verifiable certificates.",
  footerTagline: "Structured learning paths, vetted educators, and verifiable credentials.",
  faqItems: [
    {
      question: "How do I earn a SkillSphere certificate?",
      answer:
        "Complete all mandatory lessons and pass all required course quizzes according to the instructor's completion rules. Your verifiable PDF certificate unlocks automatically.",
    },
    {
      question: "Can educators upload their own videos and PDFs?",
      answer:
        "Yes. Approved teachers and Platform Administrators can upload MP4 videos, PDFs, and study resources directly in the Course Studio, build quizzes, and set certificate criteria.",
    },
    {
      question: "How does verification of certificates work?",
      answer:
        "Every issued certificate has a unique ID that anyone—including employers—can verify anytime on the public Verify Certificate page or via the PDF link.",
    },
  ],
  aboutHeading: "Building a global home for structured learning and teaching",
  aboutMission:
    "SkillSphere removes barriers between motivated learners and vetted educators through transparent workflows, interactive progress tracking, and grounded AI study guidance.",
  aboutHighlights: [
    "Accessible structured courses with real progress tracking and verified certificates",
    "Unified learner identity with vetted teacher onboarding and moderation",
    "Role-based admin governance with immutable security audit trails",
    "AI study companion grounded in course lessons alongside live human teaching",
  ],
  contactHeading: "Start a conversation with our team",
  contactIntro:
    "Reach out for learner support, teacher onboarding questions, copyright inquiries, or institutional partnerships.",
  supportHours: "Monday – Friday, 09:00 – 18:00 UTC (24h target response)",
  navbarLinks: [
    { label: "Explore Courses", to: "/courses" },
    { label: "AI Hub", to: "/ai-hub" },
    { label: "How It Works", to: "/how-it-works" },
    { label: "Teach on SkillSphere", to: "/teach" },
    { label: "About", to: "/about" },
    { label: "Contact", to: "/contact" },
  ],
  footerLinks: [
    { label: "Courses", to: "/courses" },
    { label: "Pricing", to: "/pricing" },
    { label: "About", to: "/about" },
    { label: "Contact", to: "/contact" },
    { label: "Verify Certificate", to: "/verify" },
  ],
  seoTitle: "SkillSphere AI — Global AI Learning & Teaching Platform",
  seoDescription:
    "Master practical skills with structured video courses, live classes, grounded AI study coaching, and verifiable certificates.",
  seoOgImageUrl: null,
  staticPages: {
    privacyPolicy:
      "SkillSphere collects only the account, enrollment, and learning progress records required to deliver structured courses, issue verifiable certificates, and protect platform security.",
    termsOfService:
      "Learners and educators agree to uphold academic integrity, respect intellectual property rights, and abide by SkillSphere community guidelines across courses, discussions, and live classes.",
    refundPolicy:
      "Paid course and subscription purchases are eligible for administrator review and refund in accordance with platform consumer protection terms and transaction verification.",
  },
};

export interface PlatformContentDocument {
  key: string;
  draft: PlatformCmsContentDto;
  published: PlatformCmsContentDto;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedPlatformContentDocument = HydratedDocument<PlatformContentDocument>;

const cmsSectionSchema = new Schema<PlatformCmsContentDto>(
  {
    heroEyebrow: { type: String, required: true, maxlength: 80 },
    heroTitle: { type: String, required: true, maxlength: 160 },
    heroSubtitle: { type: String, required: true, maxlength: 500 },
    heroPrimaryCtaLabel: { type: String, required: true, maxlength: 60 },
    heroSecondaryCtaLabel: { type: String, required: true, maxlength: 60 },
    noticeBannerEnabled: { type: Boolean, required: true, default: false },
    noticeBannerText: { type: String, default: "", maxlength: 400 },
    pricingNote: { type: String, default: "", maxlength: 300 },
    footerTagline: { type: String, default: "", maxlength: 220 },
    faqItems: {
      type: [
        {
          question: { type: String, required: true, maxlength: 240 },
          answer: { type: String, required: true, maxlength: 1200 },
        },
      ],
      default: [],
    },
    aboutHeading: {
      type: String,
      default: DEFAULT_PLATFORM_CMS_CONTENT.aboutHeading,
      maxlength: 160,
    },
    aboutMission: {
      type: String,
      default: DEFAULT_PLATFORM_CMS_CONTENT.aboutMission,
      maxlength: 600,
    },
    aboutHighlights: {
      type: [String],
      default: () => [...(DEFAULT_PLATFORM_CMS_CONTENT.aboutHighlights ?? [])],
    },
    contactHeading: {
      type: String,
      default: DEFAULT_PLATFORM_CMS_CONTENT.contactHeading,
      maxlength: 160,
    },
    contactIntro: {
      type: String,
      default: DEFAULT_PLATFORM_CMS_CONTENT.contactIntro,
      maxlength: 500,
    },
    supportHours: {
      type: String,
      default: DEFAULT_PLATFORM_CMS_CONTENT.supportHours,
      maxlength: 140,
    },
    navbarLinks: {
      type: [{ label: { type: String, maxlength: 50 }, to: { type: String, maxlength: 160 } }],
      default: () => [...(DEFAULT_PLATFORM_CMS_CONTENT.navbarLinks ?? [])],
      _id: false,
    },
    footerLinks: {
      type: [{ label: { type: String, maxlength: 50 }, to: { type: String, maxlength: 160 } }],
      default: () => [...(DEFAULT_PLATFORM_CMS_CONTENT.footerLinks ?? [])],
      _id: false,
    },
    seoTitle: {
      type: String,
      default: DEFAULT_PLATFORM_CMS_CONTENT.seoTitle,
      maxlength: 120,
    },
    seoDescription: {
      type: String,
      default: DEFAULT_PLATFORM_CMS_CONTENT.seoDescription,
      maxlength: 320,
    },
    seoOgImageUrl: {
      type: String,
      default: null,
      maxlength: 500,
    },
    staticPages: {
      type: {
        privacyPolicy: {
          type: String,
          default: DEFAULT_PLATFORM_CMS_CONTENT.staticPages?.privacyPolicy ?? "",
          maxlength: 12000,
        },
        termsOfService: {
          type: String,
          default: DEFAULT_PLATFORM_CMS_CONTENT.staticPages?.termsOfService ?? "",
          maxlength: 12000,
        },
        refundPolicy: {
          type: String,
          default: DEFAULT_PLATFORM_CMS_CONTENT.staticPages?.refundPolicy ?? "",
          maxlength: 8000,
        },
      },
      default: () => ({ ...DEFAULT_PLATFORM_CMS_CONTENT.staticPages }),
      _id: false,
    },
  },
  { _id: false },
);

const platformContentSchema = new Schema<PlatformContentDocument>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    draft: { type: cmsSectionSchema, required: true, default: () => DEFAULT_PLATFORM_CMS_CONTENT },
    published: {
      type: cmsSectionSchema,
      required: true,
      default: () => DEFAULT_PLATFORM_CMS_CONTENT,
    },
    publishedAt: { type: Date, default: null },
  },
  {
    collection: "platformContent",
    timestamps: true,
  },
);

export const PlatformContentModel: Model<PlatformContentDocument> =
  (mongoose.models.PlatformContent as Model<PlatformContentDocument> | undefined) ??
  mongoose.model<PlatformContentDocument>("PlatformContent", platformContentSchema);
