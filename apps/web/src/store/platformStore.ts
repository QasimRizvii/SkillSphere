import type { PlatformCmsContentDto, PlatformSettingsDto } from "@skillsphere/shared-types";
import { create } from "zustand";
import { getPublicPlatformConfig } from "@/services/ownerService";

interface PlatformState {
  settings: PlatformSettingsDto | null;
  cms: PlatformCmsContentDto | null;
  loaded: boolean;
  loadPlatformConfig: () => Promise<void>;
  refreshPlatformConfig: () => Promise<void>;
}

let inFlightLoad: Promise<void> | null = null;

export const usePlatformStore = create<PlatformState>((set, get) => ({
  settings: null,
  cms: null,
  loaded: false,

  loadPlatformConfig: async () => {
    if (get().loaded) return;
    if (!inFlightLoad) {
      inFlightLoad = getPublicPlatformConfig()
        .then((data) => {
          set({ settings: data.settings, cms: data.cms, loaded: true });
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
      set({ settings: data.settings, cms: data.cms, loaded: true });
    } catch {
      // Keep existing cached values
    }
  },
}));
