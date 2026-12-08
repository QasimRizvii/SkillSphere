import mongoose, { type HydratedDocument, type Model, Schema } from "mongoose";

export interface CategoryDocument {
  name: string;
  slug: string;
  description: string;
  icon: string;
  parentId: mongoose.Types.ObjectId | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedCategoryDocument = HydratedDocument<CategoryDocument>;

const categorySchema = new Schema<CategoryDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      unique: true,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 80,
      unique: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    icon: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
      default: "BookOpen",
    },
    parentId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
    displayOrder: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
  },
  {
    collection: "categories",
    timestamps: true,
  },
);

categorySchema.index({ isActive: 1, displayOrder: 1 });
categorySchema.index({ parentId: 1, displayOrder: 1 });

export const CategoryModel: Model<CategoryDocument> =
  (mongoose.models.Category as Model<CategoryDocument> | undefined) ??
  mongoose.model<CategoryDocument>("Category", categorySchema);
