import type { PublicUserDto } from "@skillsphere/shared-types";
import { create } from "zustand";

interface AuthState {
  accessToken: string | null;
  user: PublicUserDto | null;
  isInitialized: boolean;
  setSession: (payload: { accessToken: string; user: PublicUserDto }) => void;
  setUser: (user: PublicUserDto) => void;
  setInitialized: (initialized: boolean) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isInitialized: false,
  setSession: ({ accessToken, user }) =>
    set({
      accessToken,
      user,
      isInitialized: true,
    }),
  setUser: (user) => set({ user }),
  setInitialized: (isInitialized) => set({ isInitialized }),
  clearSession: () =>
    set({
      accessToken: null,
      user: null,
      isInitialized: true,
    }),
}));
