import { isPrivilegedAdminRole, type NotificationType } from "@skillsphere/shared-types";
import mongoose from "mongoose";
import { UserModel } from "../database/models/index.js";
import { InMemoryAuthRepository, type IAuthRepository } from "../modules/auth/auth.repository.js";
import {
  InMemoryCommunityRepository,
  type ICommunityRepository,
} from "../modules/community/community.repository.js";
import type { RealtimeEmitter } from "../sockets/realtime.js";

export interface DispatchNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
}

export class NotificationDispatcher {
  constructor(
    private readonly communityRepo: ICommunityRepository,
    private readonly realtime: RealtimeEmitter,
    private readonly authRepo: IAuthRepository,
  ) {}

  public async notifyUsers(items: DispatchNotificationInput[]): Promise<void> {
    if (items.length === 0) return;
    if (
      !(this.communityRepo instanceof InMemoryCommunityRepository) &&
      mongoose.connection.readyState !== 1
    ) {
      return;
    }
    try {
      const created = await this.communityRepo.createNotifications(
        items.map((item) => ({
          userId: item.userId,
          type: item.type,
          title: item.title.slice(0, 160),
          body: item.body.slice(0, 500),
          link: item.link ?? "/dashboard",
        })),
      );
      for (const note of created) {
        this.realtime.emitToUser(note.userId, "notification:new", { notification: note });
      }
    } catch {
      // Never block core domain writes if notification delivery encounters transient issues.
    }
  }

  public async notifyAdmins(payload: Omit<DispatchNotificationInput, "userId">): Promise<void> {
    try {
      const recipientIds: string[] = [];
      if (this.authRepo instanceof InMemoryAuthRepository) {
        for (const u of this.authRepo.users.values()) {
          if (u.status === "active" && isPrivilegedAdminRole(u.adminRole)) {
            recipientIds.push(u.id);
          }
        }
      } else if (mongoose.connection.readyState === 1) {
        const docs = await UserModel.find({
          status: "active",
          adminRole: { $in: ["admin", "owner", "super_admin"] },
        })
          .select("_id")
          .lean();
        for (const doc of docs) {
          recipientIds.push(doc._id.toString());
        }
      }

      if (recipientIds.length === 0) return;
      await this.notifyUsers(
        recipientIds.map((userId) => ({
          userId,
          ...payload,
        })),
      );
    } catch {
      // Non-fatal
    }
  }

  public async notifyAdminsAndOwners(
    payload: Omit<DispatchNotificationInput, "userId">,
  ): Promise<void> {
    return this.notifyAdmins(payload);
  }
}
