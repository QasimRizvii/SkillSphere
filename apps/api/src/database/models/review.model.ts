import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface CourseReviewDocument {
  courseId: Types.ObjectId;
  userId: Types.ObjectId;
  rating: number;
  title: string;
  comment: string;
  isHidden: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedCourseReviewDocument = HydratedDocument<CourseReviewDocument>;

const reviewSchema = new Schema<CourseReviewDocument>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    comment: { type: String, required: true, trim: true, maxlength: 1500 },
    isHidden: { type: Boolean, required: true, default: false },
  },
  {
    collection: "reviews",
    timestamps: true,
  },
);

reviewSchema.index({ courseId: 1, userId: 1 }, { unique: true });

export const ReviewModel: Model<CourseReviewDocument> =
  (mongoose.models.Review as Model<CourseReviewDocument> | undefined) ??
  mongoose.model<CourseReviewDocument>("Review", reviewSchema);
