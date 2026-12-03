import crypto from "node:crypto";
import { env } from "../../config/env.js";

export interface LiveRoomCreationResult {
  providerName: string;
  externalRoomId: string;
  joinUrl: string;
}

export interface LiveRoomProvider {
  readonly providerName: string;
  createRoom(input: { title: string; teacherId: string }): Promise<LiveRoomCreationResult>;
  buildAuthorizedJoinUrl(input: {
    externalRoomId: string;
    baseJoinUrl: string;
    userId: string;
    displayName: string;
    isHost: boolean;
  }): Promise<string>;
}

function slugifyRoomTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export class ConfigurableLiveRoomProvider implements LiveRoomProvider {
  public readonly providerName: string;
  private readonly baseUrl: string;
  private readonly signingSecret: string;

  constructor(options?: { providerName?: string; baseUrl?: string; signingSecret?: string }) {
    this.providerName = options?.providerName ?? env.LIVE_VIDEO_PROVIDER;
    this.baseUrl = (options?.baseUrl ?? env.LIVE_VIDEO_BASE_URL).replace(/\/+$/, "");
    this.signingSecret = options?.signingSecret ?? env.LIVE_VIDEO_ROOM_SECRET;
  }

  public async createRoom(input: {
    title: string;
    teacherId: string;
  }): Promise<LiveRoomCreationResult> {
    const cleanTitle = slugifyRoomTitle(input.title) || "live-room";
    const externalRoomId = `ss-${cleanTitle}-${crypto.randomBytes(4).toString("hex")}`;
    const joinUrl = `${this.baseUrl}/rooms/${externalRoomId}`;
    return {
      providerName: this.providerName,
      externalRoomId,
      joinUrl,
    };
  }

  public async buildAuthorizedJoinUrl(input: {
    externalRoomId: string;
    baseJoinUrl: string;
    userId: string;
    displayName: string;
    isHost: boolean;
  }): Promise<string> {
    const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 3;
    const role = input.isHost ? "host" : "learner";
    const payload = `${input.externalRoomId}:${input.userId}:${role}:${exp}`;
    const sig = crypto
      .createHmac("sha256", this.signingSecret)
      .update(payload)
      .digest("hex")
      .slice(0, 32);

    const url = new URL(input.baseJoinUrl || `${this.baseUrl}/rooms/${input.externalRoomId}`);
    url.searchParams.set("provider", this.providerName);
    url.searchParams.set("role", role);
    url.searchParams.set("name", input.displayName.slice(0, 60));
    url.searchParams.set("exp", String(exp));
    url.searchParams.set("sig", sig);
    return url.toString();
  }
}
