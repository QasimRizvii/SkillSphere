import { describe, expect, it } from "vitest";
import { adminReviewActionSchema, upsertTeacherApplicationSchema } from "../teacher.js";

describe("@skillsphere/validation teacher application schemas", () => {
  it("validates complete teacher application payloads and rejects unknown fields", () => {
    const valid = upsertTeacherApplicationSchema.safeParse({
      headline: "Senior Distributed Systems Educator",
      bio: "Ten years of backend engineering and mentoring cohorts across Europe and Asia.",
      expertiseAreas: ["TypeScript", "Distributed Systems"],
      languages: ["English"],
      yearsOfExperience: 8,
      qualifications: [{ title: "MSc Computer Science", institution: "TU Delft", year: 2018 }],
      experience: [
        {
          role: "Lead Instructor",
          organization: "Cloud Academy",
          startYear: 2020,
          endYear: 2024,
          description: "Taught microservices.",
        },
      ],
      portfolioUrl: "https://example.com/portfolio",
      linkedinUrl: "https://linkedin.com/in/educator",
    });
    expect(valid.success).toBe(true);

    const escalated = upsertTeacherApplicationSchema.safeParse({
      headline: "Senior Distributed Systems Educator",
      bio: "Ten years of backend engineering and mentoring cohorts across Europe and Asia.",
      expertiseAreas: ["TypeScript"],
      languages: ["English"],
      yearsOfExperience: 5,
      status: "approved",
    });
    expect(escalated.success).toBe(false);
  });

  it("requires detailed notes for reject and request_changes actions", () => {
    expect(adminReviewActionSchema.safeParse({ action: "approve", notes: "" }).success).toBe(true);
    expect(adminReviewActionSchema.safeParse({ action: "reject", notes: "short" }).success).toBe(
      false,
    );
    expect(
      adminReviewActionSchema.safeParse({
        action: "request_changes",
        notes: "Please upload a clearer PDF copy of your degree certificate.",
      }).success,
    ).toBe(true);
  });
});
