import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { LoadingPage } from "@/pages/public/LoadingPage";
import { useAuthStore } from "@/store/authStore";

interface GuestOnlyRouteProps {
  children: ReactNode;
}

export function GuestOnlyRoute({ children }: GuestOnlyRouteProps) {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const isInitialized = useAuthStore((state) => state.isInitialized);

  if (!isInitialized) {
    return <LoadingPage />;
  }

  if (user && accessToken) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
