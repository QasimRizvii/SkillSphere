import type { DiscussionAuthorBadge } from "@skillsphere/shared-types";
import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export interface EmbeddedDiscussionReply {
  replyId: string;
  authorId: Types.ObjectId;
  authorRoleBadge: DiscussionAuthorBadge;
  body: string;
  isInstructorAnswer: boolean;
  createdAt: Date;
}

export interface CourseDiscussionDocument {
  courseId: Types.ObjectId;
  lessonId: string | null;
  authorId: Types.ObjectId;
  authorRoleBadge: DiscussionAuthorBadge;
  title: string;
  body: string;
  isPinned: boolean;
  isLocked: boolean;
  isHidden: boolean;
  replies: EmbeddedDiscussionReply[];
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedCourseDiscussionDocument = HydratedDocument<CourseDiscussionDocument>;

const discussionReplySchema = new Schema<EmbeddedDiscussionReply>(
  {
    replyId: { type: String, required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    authorRoleBadge: { type: String, enum: ["learner", "instructor"], required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    isInstructorAnswer: { type: Boolean, required: true, default: false },
    createdAt: { type: Date, required: true, default: () => new Date() },
  },
  { _id: false },
);

const courseDiscussionSchema = new Schema<CourseDiscussionDocument>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true, index: true },
    lessonId: { type: String, default: null },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    authorRoleBadge: { type: String, enum: ["learner", "instructor"], required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    isPinned: { type: Boolean, required: true, default: false },
    isLocked: { type: Boolean, required: true, default: false },
    isHidden: { type: Boolean, required: true, default: false },
    replies: { type: [discussionReplySchema], default: [] },
  },
  {
    collection: "courseDiscussions",
    timestamps: true,
  },
);

courseDiscussionSchema.index({ courseId: 1, isPinned: -1, updatedAt: -1 });

export const CourseDiscussionModel: Model<CourseDiscussionDocument> =
  (mongoose.models.CourseDiscussion as Model<CourseDiscussionDocument> | undefined) ??
  mongoose.model<CourseDiscussionDocument>("CourseDiscussion", courseDiscussionSchema);
