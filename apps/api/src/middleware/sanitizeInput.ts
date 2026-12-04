import type { NextFunction, Request, Response } from "express";

const UNSAFE_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively strips MongoDB operator keys (`$...`), dot-notation traversal keys,
 * and prototype-pollution properties from request objects while preserving safe values.
 */
export function sanitizeNoSqlValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeNoSqlValue(item));
  }
  if (!isPlainRecord(value)) {
    return value;
  }

  const clean: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (UNSAFE_OBJECT_KEYS.has(key) || key.startsWith("$") || key.includes(".")) {
      continue;
    }
    clean[key] = sanitizeNoSqlValue(entry);
  }
  return clean;
}

function sanitizeRecordInPlace(target: Record<string, unknown>): void {
  for (const key of Object.keys(target)) {
    if (UNSAFE_OBJECT_KEYS.has(key) || key.startsWith("$") || key.includes(".")) {
      delete target[key];
      continue;
    }
    target[key] = sanitizeNoSqlValue(target[key]);
  }
}

/**
 * Express 5 middleware that removes MongoDB query operator keys (`$`, `.`)
 * from `req.body`, `req.params`, and `req.query` in-place.
 */
export function sanitizeMongoInput(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeNoSqlValue(req.body);
  }
  if (req.params && typeof req.params === "object") {
    sanitizeRecordInPlace(req.params as Record<string, unknown>);
  }
  if (req.query && typeof req.query === "object") {
    sanitizeRecordInPlace(req.query as Record<string, unknown>);
  }
  next();
}
