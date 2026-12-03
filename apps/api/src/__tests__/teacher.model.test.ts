import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import {
  AuditLogModel,
  TeacherApplicationModel,
  TeacherProfileModel,
  UserModel,
} from "../database/models/index.js";

describe("M3 Mongoose TeacherApplication, TeacherProfile & AuditLog Schemas", () => {
  it("enforces defaults and validation on TeacherApplicationModel and UserModel.teacherStatus", () => {
    const userId = new mongoose.Types.ObjectId();

    const user = new UserModel({
      fullName: "Dr. Sara Nair",
      email: "sara.nair@example.com",
      passwordHash: "$argon2id$v=19$m=65536,t=3,p=1$salt$hash",
      teacherStatus: "changes_requested",
    });
    expect(user.validateSync()).toBeUndefined();

    const application = new TeacherApplicationModel({
      userId,
      headline: "Senior Full-Stack & Cloud Instructor",
      bio: "Over eight years designing distributed systems and mentoring software engineers worldwide.",
      expertiseAreas: ["TypeScript", "Cloud Architecture"],
      languages: ["English", "Hindi"],
      yearsOfExperience: 8,
    });

    expect(application.validateSync()).toBeUndefined();
    expect(application.status).toBe("draft");
    expect(application.documents).toEqual([]);
    expect(application.decisionHistory).toEqual([]);
    expect(application.submittedAt).toBeNull();
  });

  it("defines unique and query indexes on TeacherApplicationModel, TeacherProfileModel, and AuditLogModel", () => {
    const appIndexes = TeacherApplicationModel.schema.indexes();
    expect(appIndexes.some(([spec, opts]) => spec.userId === 1 && opts.unique === true)).toBe(true);
    expect(appIndexes.some(([spec]) => spec.status === 1 && spec.submittedAt === -1)).toBe(true);

    const profileIndexes = TeacherProfileModel.schema.indexes();
    expect(profileIndexes.some(([spec, opts]) => spec.userId === 1 && opts.unique === true)).toBe(
      true,
    );
    expect(profileIndexes.some(([spec]) => spec.isVerifiedEducator === 1)).toBe(true);

    const auditIndexes = AuditLogModel.schema.indexes();
    expect(
      auditIndexes.some(
        ([spec]) => spec.targetType === 1 && spec.targetId === 1 && spec.createdAt === -1,
      ),
    ).toBe(true);
  });
});
