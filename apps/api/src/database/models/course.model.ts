import type {
  CourseCertificateSettingsDto,
  CourseCurrency,
  CourseLevel,
  CoursePromoVideoMetaDto,
  CourseStatus,
  LessonType,
} from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface EmbeddedCourseLesson {
  lessonId: string;
  title: string;
  description: string;
  type: LessonType;
  durationMinutes: number;
  isFreePreview: boolean;
  isMandatory: boolean;
  mediaAssetKey: string | null;
  captionsVtt?: string | null;
  order: number;
}

export interface EmbeddedCourseSection {
  sectionId: string;
  title: string;
  description: string;
  order: number;
  lessons: EmbeddedCourseLesson[];
}

export interface EmbeddedCoursePricing {
  isFree: boolean;
  amount: number;
  discountPercent?: number;
  currency: CourseCurrency;
}

export interface CourseDocument {
  teacherId: Types.ObjectId;
  teacherProfileId: Types.ObjectId | null;
  title: string;
  slug: string;
  subtitle: string;
  description: string;
  categoryId: Types.ObjectId;
  level: CourseLevel;
  language: string;
  thumbnailStorageKey: string | null;
  promoVideoMeta: CoursePromoVideoMetaDto | null;
  certificateSettings: CourseCertificateSettingsDto;
  pricing: EmbeddedCoursePricing;
  learningOutcomes: string[];
  prerequisites: string[];
  tags: string[];
  sections: EmbeddedCourseSection[];
  totalDurationMinutes: number;
  totalLessons: number;
  status: CourseStatus;
  moderationNotes: string;
  moderatedBy: Types.ObjectId | null;
  moderatedAt: Date | null;
  ratingAverage: number;
  ratingCount: number;
  enrollmentCount: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedCourseDocument = HydratedDocument<CourseDocument>;

const courseLessonSchema = new Schema<EmbeddedCourseLesson>(
  {
    lessonId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    type: {
      type: String,
      enum: ["video", "article", "quiz", "resource", "assignment", "live"],
      required: true,
    },
    durationMinutes: { type: Number, required: true, min: 1, max: 600 },
    isFreePreview: { type: Boolean, required: true, default: false },
    isMandatory: { type: Boolean, required: true, default: true },
    mediaAssetKey: { type: String, default: null },
    captionsVtt: { type: String, default: null, maxlength: 20000 },
    order: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const courseSectionSchema = new Schema<EmbeddedCourseSection>(
  {
    sectionId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 600, default: "" },
    order: { type: Number, required: true, min: 0 },
    lessons: { type: [courseLessonSchema], default: [] },
  },
  { _id: false },
);

const coursePricingSchema = new Schema<EmbeddedCoursePricing>(
  {
    isFree: { type: Boolean, required: true, default: false },
    amount: { type: Number, required: true, min: 0, default: 0 },
    discountPercent: { type: Number, min: 0, max: 90, default: 0 },
    currency: { type: String, enum: ["INR", "USD"], required: true, default: "INR" },
  },
  { _id: false },
);

const courseSchema = new Schema<CourseDocument>(
  {
    teacherId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    teacherProfileId: {
      type: Schema.Types.ObjectId,
      ref: "TeacherProfile",
      default: null,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 180,
      unique: true,
    },
    subtitle: { type: String, required: true, trim: true, maxlength: 240 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    level: {
      type: String,
      enum: ["beginner", "intermediate", "advanced", "all_levels"],
      required: true,
      default: "all_levels",
    },
    language: { type: String, required: true, trim: true, maxlength: 40, default: "English" },
    thumbnailStorageKey: { type: String, default: null },
    promoVideoMeta: {
      type: {
        durationSeconds: { type: Number },
        aspectRatio: { type: String },
        notes: { type: String },
      },
      default: null,
      _id: false,
    },
    certificateSettings: {
      type: {
        requireAllMandatoryLessons: { type: Boolean, default: true },
        requireAllQuizzesPassed: { type: Boolean, default: true },
        minimumQuizPassingPercent: { type: Number, min: 1, max: 100, default: 70 },
        requireFinalAssessment: { type: Boolean, default: false },
        finalAssessmentLessonId: { type: String, default: null },
      },
      default: () => ({
        requireAllMandatoryLessons: true,
        requireAllQuizzesPassed: true,
        minimumQuizPassingPercent: 70,
        requireFinalAssessment: false,
        finalAssessmentLessonId: null,
      }),
      _id: false,
    },
    pricing: { type: coursePricingSchema, required: true },
    learningOutcomes: { type: [String], default: [] },
    prerequisites: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    sections: { type: [courseSectionSchema], default: [] },
    totalDurationMinutes: { type: Number, required: true, min: 0, default: 0 },
    totalLessons: { type: Number, required: true, min: 0, default: 0 },
    status: {
      type: String,
      enum: ["draft", "pending_review", "published", "rejected", "suspended", "archived"],
      required: true,
      default: "draft",
    },
    moderationNotes: { type: String, trim: true, maxlength: 1000, default: "" },
    moderatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    moderatedAt: { type: Date, default: null },
    ratingAverage: { type: Number, required: true, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, required: true, min: 0, default: 0 },
    enrollmentCount: { type: Number, required: true, min: 0, default: 0 },
    publishedAt: { type: Date, default: null },
  },
  {
    collection: "courses",
    timestamps: true,
  },
);

courseSchema.index({ status: 1, categoryId: 1, publishedAt: -1 });
courseSchema.index({ teacherId: 1, status: 1 });
courseSchema.index({ title: "text", subtitle: "text", tags: "text" });

export const CourseModel: Model<CourseDocument> =
  (mongoose.models.Course as Model<CourseDocument> | undefined) ??
  mongoose.model<CourseDocument>("Course", courseSchema);
