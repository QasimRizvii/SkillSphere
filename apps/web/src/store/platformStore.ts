import type {
  FeatureFlagKey,
  FeatureFlagSettingDto,
  PlatformCmsContentDto,
  PlatformSettingsDto,
  PublicPlatformStatsDto,
  PublicUserDto,
} from "@skillsphere/shared-types";
import { isPrivilegedAdminRole } from "@skillsphere/shared-types";
import { create } from "zustand";
import { getPublicPlatformConfig } from "@/services/adminService";

interface PlatformState {
  settings: PlatformSettingsDto | null;
  cms: PlatformCmsContentDto | null;
  featureFlags: FeatureFlagSettingDto[];
  stats: PublicPlatformStatsDto | null;
  loaded: boolean;
  loadPlatformConfig: () => Promise<void>;
  refreshPlatformConfig: () => Promise<void>;
}

let inFlightLoad: Promise<void> | null = null;

export const usePlatformStore = create<PlatformState>((set, get) => ({
  settings: null,
  cms: null,
  featureFlags: [],
  stats: null,
  loaded: false,

  loadPlatformConfig: async () => {
    if (get().loaded) return;
    if (!inFlightLoad) {
      inFlightLoad = getPublicPlatformConfig()
        .then((data) => {
          set({
            settings: data.settings,
            cms: data.cms,
            featureFlags: data.featureFlags ?? [],
            stats: data.stats ?? null,
            loaded: true,
          });
        })
        .catch(() => {
          set({ loaded: true });
        })
        .finally(() => {
          inFlightLoad = null;
        });
    }
    return inFlightLoad;
  },

  refreshPlatformConfig: async () => {
    try {
      const data = await getPublicPlatformConfig();
      set({
        settings: data.settings,
        cms: data.cms,
        featureFlags: data.featureFlags ?? [],
        stats: data.stats ?? null,
        loaded: true,
      });
    } catch {
      // Keep existing cached values
    }
  },
}));

export function isFeatureFlagEnabled(
  flags: FeatureFlagSettingDto[],
  key: FeatureFlagKey,
  user?: PublicUserDto | null,
): boolean {
  const flag = flags.find((f) => f.key === key);
  if (!flag) return true;
  if (!flag.enabled) return false;
  const now = Date.now();
  if (flag.scheduledStartAt && new Date(flag.scheduledStartAt).getTime() > now) return false;
  if (flag.scheduledEndAt && new Date(flag.scheduledEndAt).getTime() < now) return false;
  if (flag.allowedRoles.includes("all")) return true;
  if (!user) return false;
  if (isPrivilegedAdminRole(user.adminRole) && flag.allowedRoles.includes("admin")) return true;
  if (user.capabilities.teacher && flag.allowedRoles.includes("teacher")) return true;
  if (user.capabilities.learner && flag.allowedRoles.includes("student")) return true;
  return false;
}
