import type { ContactSubmissionCategory, ContactSubmissionStatus } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface ContactSubmissionDocument {
  fullName: string;
  email: string;
  category: ContactSubmissionCategory;
  subject: string;
  message: string;
  status: ContactSubmissionStatus;
  resolutionNotes: string;
  resolvedBy: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedContactSubmissionDocument = HydratedDocument<ContactSubmissionDocument>;

const contactSubmissionSchema = new Schema<ContactSubmissionDocument>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    category: {
      type: String,
      enum: ["learner", "teacher", "institution", "general"],
      default: "general",
      required: true,
    },
    subject: { type: String, default: "General Inquiry", trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 4000 },
    status: {
      type: String,
      enum: ["open", "in_progress", "resolved"],
      default: "open",
      required: true,
      index: true,
    },
    resolutionNotes: { type: String, default: "", maxlength: 1000 },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  {
    collection: "contactSubmissions",
    timestamps: true,
  },
);

contactSubmissionSchema.index({ createdAt: -1 });

export const ContactSubmissionModel: Model<ContactSubmissionDocument> =
  (mongoose.models.ContactSubmission as Model<ContactSubmissionDocument> | undefined) ??
  mongoose.model<ContactSubmissionDocument>("ContactSubmission", contactSubmissionSchema);
