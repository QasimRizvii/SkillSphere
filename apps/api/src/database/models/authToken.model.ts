import mongoose, { type HydratedDocument, type Model, Schema, type Types } from "mongoose";

export type AuthTokenType = "email_verification" | "password_reset";

export interface AuthTokenDocument {
  userId: Types.ObjectId;
  type: AuthTokenType;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type HydratedAuthTokenDocument = HydratedDocument<AuthTokenDocument>;

const authTokenSchema = new Schema<AuthTokenDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["email_verification", "password_reset"],
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    usedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: "authTokens",
    timestamps: true,
  },
);

authTokenSchema.index({ userId: 1, type: 1 });
authTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthTokenModel: Model<AuthTokenDocument> =
  (mongoose.models.AuthToken as Model<AuthTokenDocument> | undefined) ??
  mongoose.model<AuthTokenDocument>("AuthToken", authTokenSchema);
