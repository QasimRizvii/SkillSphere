import type { PublicUserDto } from "@skillsphere/shared-types";
import { create } from "zustand";

interface AuthState {
  accessToken: string | null;
  user: PublicUserDto | null;
  isInitialized: boolean;
  postAuthRedirect: string | null;
  setSession: (payload: {
    accessToken: string;
    user: PublicUserDto;
    postAuthRedirect?: string | null;
  }) => void;
  setUser: (user: PublicUserDto) => void;
  setInitialized: (initialized: boolean) => void;
  setPostAuthRedirect: (path: string | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isInitialized: false,
  postAuthRedirect: null,
  setSession: ({ accessToken, user, postAuthRedirect = null }) =>
    set({
      accessToken,
      user,
      isInitialized: true,
      postAuthRedirect,
    }),
  setUser: (user) => set({ user }),
  setInitialized: (isInitialized) => set({ isInitialized }),
  setPostAuthRedirect: (postAuthRedirect) => set({ postAuthRedirect }),
  clearSession: () =>
    set({
      accessToken: null,
      user: null,
      isInitialized: true,
      postAuthRedirect: null,
    }),
}));
