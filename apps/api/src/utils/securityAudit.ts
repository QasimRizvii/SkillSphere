import mongoose from "mongoose";
import { AuditLogModel } from "../database/models/index.js";

export type AuditEventStatus = "success" | "denied" | "failure";

export interface AuditEventInput {
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  status?: AuditEventStatus;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

export interface StoredAuditLogEntry {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  targetType: string;
  targetId: string;
  status: AuditEventStatus;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

const inMemoryAuditBuffer: StoredAuditLogEntry[] = [];
const MAX_IN_MEMORY_LOGS = 500;

export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  const actorObjectId =
    input.actorId && mongoose.Types.ObjectId.isValid(input.actorId)
      ? new mongoose.Types.ObjectId(input.actorId)
      : null;

  const entry: StoredAuditLogEntry = {
    id: new mongoose.Types.ObjectId().toString(),
    actorId: actorObjectId ? actorObjectId.toString() : null,
    actorEmail: input.actorEmail ?? null,
    actorRole: input.actorRole ?? null,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    status: input.status ?? "success",
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
    metadata: input.metadata ?? {},
    createdAt: new Date().toISOString(),
  };

  inMemoryAuditBuffer.unshift(entry);
  if (inMemoryAuditBuffer.length > MAX_IN_MEMORY_LOGS) {
    inMemoryAuditBuffer.length = MAX_IN_MEMORY_LOGS;
  }

  if (mongoose.connection.readyState === 1) {
    try {
      await AuditLogModel.create({
        actorId: actorObjectId,
        actorEmail: input.actorEmail ?? null,
        actorRole: input.actorRole ?? null,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        status: input.status ?? "success",
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        metadata: input.metadata ?? {},
      });
    } catch {
      // Never abort business transactions on non-critical audit sink write failures
    }
  }
}

export async function queryAuditLogs(options: {
  action?: string;
  status?: AuditEventStatus;
  targetType?: string;
  actorOrTargetUserId?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: StoredAuditLogEntry[];
  total: number;
  page: number;
  limit: number;
}> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, Math.min(100, options.limit ?? 30));

  if (mongoose.connection.readyState === 1) {
    const filter: Record<string, unknown> = {};
    if (options.action) {
      filter.action = {
        $regex: options.action.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        $options: "i",
      };
    }
    if (options.status) filter.status = options.status;
    if (options.targetType) filter.targetType = options.targetType;
    if (options.actorOrTargetUserId) {
      const ors: Array<Record<string, unknown>> = [{ targetId: options.actorOrTargetUserId }];
      if (mongoose.Types.ObjectId.isValid(options.actorOrTargetUserId)) {
        ors.push({ actorId: new mongoose.Types.ObjectId(options.actorOrTargetUserId) });
      }
      filter.$or = ors;
    }

    const [docs, total] = await Promise.all([
      AuditLogModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLogModel.countDocuments(filter),
    ]);

    return {
      items: docs.map((doc) => ({
        id: doc._id.toString(),
        actorId: doc.actorId ? doc.actorId.toString() : null,
        actorEmail: doc.actorEmail ?? null,
        actorRole: doc.actorRole ?? null,
        action: doc.action,
        targetType: doc.targetType,
        targetId: doc.targetId,
        status: doc.status ?? "success",
        ipAddress: doc.ipAddress ?? null,
        userAgent: doc.userAgent ?? null,
        metadata: (doc.metadata as Record<string, unknown>) ?? {},
        createdAt: doc.createdAt.toISOString(),
      })),
      total,
      page,
      limit,
    };
  }

  const filtered = inMemoryAuditBuffer.filter((item) => {
    if (options.action && !item.action.toLowerCase().includes(options.action.toLowerCase())) {
      return false;
    }
    if (options.status && item.status !== options.status) return false;
    if (options.targetType && item.targetType !== options.targetType) return false;
    if (
      options.actorOrTargetUserId &&
      item.actorId !== options.actorOrTargetUserId &&
      item.targetId !== options.actorOrTargetUserId
    ) {
      return false;
    }
    return true;
  });

  const start = (page - 1) * limit;
  return {
    items: filtered.slice(start, start + limit),
    total: filtered.length,
    page,
    limit,
  };
}
