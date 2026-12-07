import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface TeacherProfileDocument {
  userId: Types.ObjectId;
  displayName: string;
  headline: string;
  bio: string;
  expertiseAreas: string[];
  languages: string[];
  qualificationsSummary: string;
  isVerifiedEducator: boolean;
  customCommissionPercent: number | null;
  approvedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedTeacherProfileDocument = HydratedDocument<TeacherProfileDocument>;

const teacherProfileSchema = new Schema<TeacherProfileDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
    headline: { type: String, required: true, trim: true, maxlength: 140 },
    bio: { type: String, required: true, trim: true, maxlength: 2000 },
    expertiseAreas: { type: [String], default: [] },
    languages: { type: [String], default: [] },
    qualificationsSummary: { type: String, trim: true, maxlength: 500, default: "" },
    isVerifiedEducator: { type: Boolean, required: true, default: true },
    customCommissionPercent: { type: Number, default: null, min: 0, max: 95 },
    approvedAt: { type: Date, required: true, default: Date.now },
  },
  {
    collection: "teacherProfiles",
    timestamps: true,
  },
);

teacherProfileSchema.index({ isVerifiedEducator: 1 });

export const TeacherProfileModel: Model<TeacherProfileDocument> =
  (mongoose.models.TeacherProfile as Model<TeacherProfileDocument> | undefined) ??
  mongoose.model<TeacherProfileDocument>("TeacherProfile", teacherProfileSchema);
