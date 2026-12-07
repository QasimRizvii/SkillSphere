import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { LoadingPage } from "@/pages/public/LoadingPage";
import { useAuthStore } from "@/store/authStore";
import { resolveRoleHomePath } from "@/utils/courseFormat";

interface GuestOnlyRouteProps {
  children: ReactNode;
}

interface LocationState {
  from?: { pathname?: string; search?: string };
}

export function GuestOnlyRoute({ children }: GuestOnlyRouteProps) {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const postAuthRedirect = useAuthStore((state) => state.postAuthRedirect);

  const isAuthed = Boolean(user && accessToken);
  const fromLoc = (location.state as LocationState | null)?.from;
  const fromPath = fromLoc?.pathname ? `${fromLoc.pathname}${fromLoc.search ?? ""}` : undefined;
  const target = postAuthRedirect || fromPath || resolveRoleHomePath(user);

  if (!isInitialized) {
    return <LoadingPage />;
  }

  if (isAuthed) {
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}
