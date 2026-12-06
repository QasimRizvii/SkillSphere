import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export interface InstitutionalInquiryDocument {
  organizationName: string;
  contactName: string;
  contactEmail: string;
  seatCount: number;
  notes: string;
  status: "new" | "contacted" | "closed";
  adminNotes: string;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedInstitutionalInquiryDocument = HydratedDocument<InstitutionalInquiryDocument>;

const institutionalInquirySchema = new Schema<InstitutionalInquiryDocument>(
  {
    organizationName: { type: String, required: true, trim: true, maxlength: 140 },
    contactName: { type: String, required: true, trim: true, maxlength: 120 },
    contactEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    seatCount: { type: Number, required: true, min: 5, max: 50000 },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    status: {
      type: String,
      enum: ["new", "contacted", "closed"],
      required: true,
      default: "new",
    },
    adminNotes: { type: String, trim: true, maxlength: 1000, default: "" },
  },
  {
    collection: "institutionalInquiries",
    timestamps: true,
  },
);

institutionalInquirySchema.index({ status: 1, createdAt: -1 });
institutionalInquirySchema.index({ contactEmail: 1 });

export const InstitutionalInquiryModel: Model<InstitutionalInquiryDocument> =
  (mongoose.models.InstitutionalInquiry as Model<InstitutionalInquiryDocument> | undefined) ??
  mongoose.model<InstitutionalInquiryDocument>("InstitutionalInquiry", institutionalInquirySchema);
