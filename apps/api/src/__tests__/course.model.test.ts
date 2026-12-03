import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { CategoryModel, CourseModel, CourseReportModel } from "../database/models/index.js";

describe("M4 Mongoose Category, Course & CourseReport Schemas", () => {
  it("enforces defaults and validation on CategoryModel, CourseModel, and CourseReportModel", () => {
    const teacherId = new mongoose.Types.ObjectId();
    const categoryId = new mongoose.Types.ObjectId();

    const category = new CategoryModel({
      name: "Cloud Architecture",
      slug: "CLOUD-ARCHITECTURE",
      description: "Distributed systems, containers, and scalable backends.",
    });
    expect(category.validateSync()).toBeUndefined();
    expect(category.slug).toBe("cloud-architecture");
    expect(category.isActive).toBe(true);

    const course = new CourseModel({
      teacherId,
      title: "Production TypeScript Systems",
      slug: "production-typescript-systems",
      subtitle: "Design clean Express, React, and MongoDB architectures.",
      description: "Deep dive into monorepo patterns, strict schemas, and end-to-end tests.",
      categoryId,
      pricing: { isFree: false, amount: 499, currency: "INR" },
    });
    expect(course.validateSync()).toBeUndefined();
    expect(course.status).toBe("draft");
    expect(course.ratingAverage).toBe(0);
    expect(course.ratingCount).toBe(0);
    expect(course.enrollmentCount).toBe(0);

    const report = new CourseReportModel({
      courseId: course._id,
      reporterId: teacherId,
      reason: "broken_media",
      details: "Preview video fails to load in section 1.",
    });
    expect(report.validateSync()).toBeUndefined();
    expect(report.status).toBe("open");
  });

  it("defines required indexes on CategoryModel, CourseModel, and CourseReportModel", () => {
    const categoryIndexes = CategoryModel.schema.indexes();
    expect(categoryIndexes.some(([spec, opts]) => spec.slug === 1 && opts.unique === true)).toBe(
      true,
    );

    const courseIndexes = CourseModel.schema.indexes();
    expect(courseIndexes.some(([spec, opts]) => spec.slug === 1 && opts.unique === true)).toBe(
      true,
    );
    expect(
      courseIndexes.some(
        ([spec]) => spec.status === 1 && spec.categoryId === 1 && spec.publishedAt === -1,
      ),
    ).toBe(true);
    expect(courseIndexes.some(([spec]) => spec.teacherId === 1 && spec.status === 1)).toBe(true);
    expect(courseIndexes.some(([spec]) => spec.title === "text")).toBe(true);

    const reportIndexes = CourseReportModel.schema.indexes();
    expect(reportIndexes.some(([spec]) => spec.status === 1 && spec.createdAt === -1)).toBe(true);
  });
});
