import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AppError } from "./appError.js";

export const MAX_VERIFICATION_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_DOCUMENTS_PER_APPLICATION = 5;
export const MAX_COURSE_THUMBNAIL_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_COURSE_MEDIA_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_ASSIGNMENT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const ALLOWED_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const ALLOWED_COURSE_MEDIA_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "video/mp4",
] as const;

export type AllowedDocumentMimeType = (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];
export type AllowedCourseMediaMimeType = (typeof ALLOWED_COURSE_MEDIA_MIME_TYPES)[number];

const MIME_TO_EXTENSION: Record<AllowedDocumentMimeType | "video/mp4", string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "video/mp4": "mp4",
};

const EXTENSION_TO_IMAGE_MIME: Record<string, AllowedImageMimeType> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

/**
 * Inspects file magic bytes to determine real content format instead of trusting extensions or headers.
 */
export function detectMagicMimeType(buffer: Buffer): AllowedDocumentMimeType | null {
  const media = detectExtendedMagicMimeType(buffer);
  if (!media || media === "video/mp4") {
    return null;
  }
  return media;
}

export function detectExtendedMagicMimeType(
  buffer: Buffer,
): AllowedDocumentMimeType | "video/mp4" | null {
  if (buffer.length < 12) {
    return null;
  }

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return "application/pdf";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // WEBP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }

  // MP4: ....ftyp
  if (buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70) {
    return "video/mp4";
  }

  return null;
}

export function inferThumbnailMimeType(storageKey: string): AllowedImageMimeType | null {
  const ext = path.extname(storageKey).toLowerCase();
  return EXTENSION_TO_IMAGE_MIME[ext] ?? null;
}

export function inferCourseMediaMimeType(
  storageKey: string,
): AllowedCourseMediaMimeType | "application/pdf" | null {
  const ext = path.extname(storageKey).toLowerCase();
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".pdf") return "application/pdf";
  return EXTENSION_TO_IMAGE_MIME[ext] ?? null;
}

export function sanitizeFilename(originalName: string): string {
  const base = path.basename(originalName).replace(/[^a-zA-Z0-9._-]/g, "_");
  const trimmed = base.replace(/^_+/, "").slice(0, 120);
  return trimmed || "verification-document";
}

export function validateUploadedDocument(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): {
  detectedMimeType: AllowedDocumentMimeType;
  extension: string;
  sanitizedOriginalName: string;
} {
  if (file.size <= 0 || file.buffer.length === 0) {
    throw new AppError("Uploaded document must not be empty", 400, "EMPTY_FILE");
  }

  if (file.size > MAX_VERIFICATION_FILE_BYTES) {
    throw new AppError("File size must not exceed 5 MB", 400, "FILE_TOO_LARGE");
  }

  const detectedMimeType = detectMagicMimeType(file.buffer);
  if (!detectedMimeType) {
    throw new AppError(
      "Unsupported file content. Allowed formats: PDF, PNG, JPEG, WEBP",
      400,
      "INVALID_FILE_TYPE",
    );
  }

  // Normalize image/jpg alias to image/jpeg if sent by clients
  const declaredMime = file.mimetype === "image/jpg" ? "image/jpeg" : file.mimetype;
  if (
    !ALLOWED_DOCUMENT_MIME_TYPES.includes(declaredMime as AllowedDocumentMimeType) ||
    declaredMime !== detectedMimeType
  ) {
    throw new AppError(
      "Uploaded file MIME type does not match verified file content",
      400,
      "MIME_MISMATCH",
    );
  }

  return {
    detectedMimeType,
    extension: MIME_TO_EXTENSION[detectedMimeType],
    sanitizedOriginalName: sanitizeFilename(file.originalname),
  };
}

export function validateUploadedAssignmentFile(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): {
  detectedMimeType: AllowedDocumentMimeType;
  extension: string;
  sanitizedOriginalName: string;
} {
  if (file.size <= 0 || file.buffer.length === 0) {
    throw new AppError("Uploaded assignment file must not be empty", 400, "EMPTY_FILE");
  }

  if (file.size > MAX_ASSIGNMENT_FILE_BYTES) {
    throw new AppError("Assignment file size must not exceed 10 MB", 400, "FILE_TOO_LARGE");
  }

  const detectedMimeType = detectMagicMimeType(file.buffer);
  if (!detectedMimeType) {
    throw new AppError(
      "Unsupported assignment file format. Allowed formats: PDF, PNG, JPEG, WEBP",
      400,
      "INVALID_FILE_TYPE",
    );
  }

  const declaredMime = file.mimetype === "image/jpg" ? "image/jpeg" : file.mimetype;
  if (
    !ALLOWED_DOCUMENT_MIME_TYPES.includes(declaredMime as AllowedDocumentMimeType) ||
    declaredMime !== detectedMimeType
  ) {
    throw new AppError(
      "Uploaded assignment file MIME type does not match verified content",
      400,
      "MIME_MISMATCH",
    );
  }

  return {
    detectedMimeType,
    extension: MIME_TO_EXTENSION[detectedMimeType],
    sanitizedOriginalName: sanitizeFilename(file.originalname),
  };
}

export function validateUploadedCourseThumbnail(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): {
  detectedMimeType: AllowedImageMimeType;
  extension: string;
  sanitizedOriginalName: string;
} {
  if (file.size <= 0 || file.buffer.length === 0) {
    throw new AppError("Uploaded thumbnail must not be empty", 400, "EMPTY_FILE");
  }

  if (file.size > MAX_COURSE_THUMBNAIL_BYTES) {
    throw new AppError("Thumbnail size must not exceed 5 MB", 400, "FILE_TOO_LARGE");
  }

  const detectedMimeType = detectMagicMimeType(file.buffer);
  if (
    !detectedMimeType ||
    !ALLOWED_IMAGE_MIME_TYPES.includes(detectedMimeType as AllowedImageMimeType)
  ) {
    throw new AppError(
      "Unsupported thumbnail format. Allowed formats: PNG, JPEG, WEBP",
      400,
      "INVALID_FILE_TYPE",
    );
  }

  const declaredMime = file.mimetype === "image/jpg" ? "image/jpeg" : file.mimetype;
  if (declaredMime !== detectedMimeType) {
    throw new AppError(
      "Uploaded thumbnail MIME type does not match verified image content",
      400,
      "MIME_MISMATCH",
    );
  }

  return {
    detectedMimeType: detectedMimeType as AllowedImageMimeType,
    extension: MIME_TO_EXTENSION[detectedMimeType],
    sanitizedOriginalName: sanitizeFilename(file.originalname),
  };
}

export function validateUploadedCourseMedia(file: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}): {
  detectedMimeType: AllowedCourseMediaMimeType | "application/pdf";
  extension: string;
  sanitizedOriginalName: string;
} {
  if (file.size <= 0 || file.buffer.length === 0) {
    throw new AppError("Uploaded lesson media must not be empty", 400, "EMPTY_FILE");
  }

  if (file.size > MAX_COURSE_MEDIA_BYTES) {
    throw new AppError("Lesson media size must not exceed 25 MB", 400, "FILE_TOO_LARGE");
  }

  const detectedMimeType = detectExtendedMagicMimeType(file.buffer);
  if (!detectedMimeType) {
    throw new AppError(
      "Unsupported lesson media format. Allowed formats: MP4, PDF, PNG, JPEG, WEBP",
      400,
      "INVALID_FILE_TYPE",
    );
  }

  const declaredMime = file.mimetype === "image/jpg" ? "image/jpeg" : file.mimetype;
  if (declaredMime !== detectedMimeType) {
    throw new AppError(
      "Uploaded lesson media MIME type does not match verified content",
      400,
      "MIME_MISMATCH",
    );
  }

  return {
    detectedMimeType,
    extension: MIME_TO_EXTENSION[detectedMimeType],
    sanitizedOriginalName: sanitizeFilename(file.originalname),
  };
}

export interface DocumentStorageProvider {
  saveDocument(input: { buffer: Buffer; extension: string }): Promise<string>;
  readDocument(storageKey: string): Promise<Buffer>;
  deleteDocument(storageKey: string): Promise<void>;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class LocalPrivateDocumentStorage implements DocumentStorageProvider {
  private readonly baseDir: string;

  constructor(baseDir = path.resolve(__dirname, "../../../../storage/teacher-documents")) {
    this.baseDir = path.resolve(baseDir);
  }

  private resolveSafePath(storageKey: string): string {
    const cleanKey = path.basename(storageKey);
    const resolved = path.resolve(this.baseDir, cleanKey);
    if (!resolved.startsWith(this.baseDir + path.sep)) {
      throw new AppError("Invalid storage key path", 400, "INVALID_STORAGE_KEY");
    }
    return resolved;
  }

  public async saveDocument(input: { buffer: Buffer; extension: string }): Promise<string> {
    await fs.mkdir(this.baseDir, { recursive: true });
    const storageKey = `${crypto.randomUUID()}.${input.extension}`;
    const targetPath = this.resolveSafePath(storageKey);
    await fs.writeFile(targetPath, input.buffer, { mode: 0o600 });
    return storageKey;
  }

  public async readDocument(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(targetPath);
    } catch {
      throw new AppError("Verification document file not found", 404, "DOCUMENT_NOT_FOUND");
    }
  }

  public async deleteDocument(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(targetPath);
    } catch {
      // Ignore if file already removed
    }
  }
}

export class LocalCourseMediaStorage extends LocalPrivateDocumentStorage {
  constructor(baseDir = path.resolve(__dirname, "../../../../storage/course-media")) {
    super(baseDir);
  }
}

export class InMemoryDocumentStorage implements DocumentStorageProvider {
  public readonly objects = new Map<string, Buffer>();

  public async saveDocument(input: { buffer: Buffer; extension: string }): Promise<string> {
    const storageKey = `${crypto.randomUUID()}.${input.extension}`;
    this.objects.set(storageKey, Buffer.from(input.buffer));
    return storageKey;
  }

  public async readDocument(storageKey: string): Promise<Buffer> {
    const buf = this.objects.get(storageKey);
    if (!buf) {
      throw new AppError("Verification document file not found", 404, "DOCUMENT_NOT_FOUND");
    }
    return buf;
  }

  public async deleteDocument(storageKey: string): Promise<void> {
    this.objects.delete(storageKey);
  }
}
