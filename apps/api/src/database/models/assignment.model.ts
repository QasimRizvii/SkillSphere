import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface AssignmentDocument {
  courseId: Types.ObjectId;
  sectionId: string;
  lessonId: string;
  title: string;
  instructions: string;
  dueAt: Date | null;
  maxPoints: number;
  allowFileUpload: boolean;
  allowTextSubmission: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedAssignmentDocument = HydratedDocument<AssignmentDocument>;

const assignmentSchema = new Schema<AssignmentDocument>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    sectionId: { type: String, required: true },
    lessonId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    instructions: { type: String, required: true, trim: true, maxlength: 5000 },
    dueAt: { type: Date, default: null },
    maxPoints: { type: Number, required: true, min: 1, max: 1000, default: 100 },
    allowFileUpload: { type: Boolean, required: true, default: true },
    allowTextSubmission: { type: Boolean, required: true, default: true },
  },
  {
    collection: "assignments",
    timestamps: true,
  },
);

assignmentSchema.index({ courseId: 1, lessonId: 1 }, { unique: true });

export const AssignmentModel: Model<AssignmentDocument> =
  (mongoose.models.Assignment as Model<AssignmentDocument> | undefined) ??
  mongoose.model<AssignmentDocument>("Assignment", assignmentSchema);
