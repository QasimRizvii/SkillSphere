import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import {
  AssessmentAttemptModel,
  AssessmentModel,
  CertificateModel,
  EnrollmentModel,
  LearningProgressModel,
} from "../database/models/index.js";

describe("M5 Mongoose Enrollment, Progress, Assessment & Certificate Schemas", () => {
  it("enforces defaults and validation across all M5 models", () => {
    const userId = new mongoose.Types.ObjectId();
    const courseId = new mongoose.Types.ObjectId();

    const enrollment = new EnrollmentModel({
      userId,
      courseId,
      totalLessonsSnapshot: 8,
    });
    expect(enrollment.validateSync()).toBeUndefined();
    expect(enrollment.status).toBe("active");
    expect(enrollment.progressPercent).toBe(0);
    expect(enrollment.completedLessonsCount).toBe(0);

    const progress = new LearningProgressModel({
      userId,
      courseId,
      enrollmentId: enrollment._id,
      lessonId: "les-1",
    });
    expect(progress.validateSync()).toBeUndefined();
    expect(progress.isCompleted).toBe(false);
    expect(progress.lastPositionSeconds).toBe(0);

    const assessment = new AssessmentModel({
      courseId,
      sectionId: "sec-1",
      lessonId: "les-quiz-1",
      title: "Module 1 Quiz",
      questions: [
        {
          questionId: "q-1",
          prompt: "Which tool checks TypeScript types?",
          options: ["tsc", "prettier"],
          correctOptionIndex: 0,
        },
      ],
    });
    expect(assessment.validateSync()).toBeUndefined();
    expect(assessment.passingScorePercent).toBe(70);

    const attempt = new AssessmentAttemptModel({
      userId,
      courseId,
      assessmentId: assessment._id,
      attemptNumber: 1,
      answers: [{ questionId: "q-1", selectedOptionIndex: 0 }],
      scorePercent: 100,
      passed: true,
    });
    expect(attempt.validateSync()).toBeUndefined();

    const cert = new CertificateModel({
      certificateNumber: "ss-2026-abcd1234",
      userId,
      courseId,
      enrollmentId: enrollment._id,
      learnerNameSnapshot: "Amina Rahman",
      courseTitleSnapshot: "TypeScript Mastery",
      instructorNameSnapshot: "Prof. Kavya Rao",
    });
    expect(cert.validateSync()).toBeUndefined();
    expect(cert.certificateNumber).toBe("SS-2026-ABCD1234");
    expect(cert.isValid).toBe(true);
  });

  it("defines required unique and compound indexes across M5 models", () => {
    const enrollmentIndexes = EnrollmentModel.schema.indexes();
    expect(
      enrollmentIndexes.some(
        ([spec, opts]) => spec.userId === 1 && spec.courseId === 1 && opts.unique === true,
      ),
    ).toBe(true);

    const progressIndexes = LearningProgressModel.schema.indexes();
    expect(
      progressIndexes.some(
        ([spec, opts]) =>
          spec.userId === 1 && spec.courseId === 1 && spec.lessonId === 1 && opts.unique === true,
      ),
    ).toBe(true);

    const attemptIndexes = AssessmentAttemptModel.schema.indexes();
    expect(
      attemptIndexes.some(
        ([spec, opts]) =>
          spec.userId === 1 &&
          spec.assessmentId === 1 &&
          spec.attemptNumber === 1 &&
          opts.unique === true,
      ),
    ).toBe(true);

    const certIndexes = CertificateModel.schema.indexes();
    expect(
      certIndexes.some(([spec, opts]) => spec.certificateNumber === 1 && opts.unique === true),
    ).toBe(true);
    expect(
      certIndexes.some(([spec, opts]) => spec.enrollmentId === 1 && opts.unique === true),
    ).toBe(true);
  });
});
