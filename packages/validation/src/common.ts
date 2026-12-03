import { z } from "zod";

/**
 * Standard pagination query schema with safe defaults and upper bounds.
 */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/**
 * MongoDB ObjectId validation schema (24-character hex string).
 */
export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid identifier format");

/**
 * Reusable trimmed non-empty string validator.
 */
export const nonEmptyStringSchema = z.string().trim().min(1, "Value must not be empty");

export type PaginationQueryInput = z.input<typeof paginationQuerySchema>;
export type PaginationQueryOutput = z.output<typeof paginationQuerySchema>;
