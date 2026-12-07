import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  hasAdminPermission,
  isPrivilegedAdminRole,
  type AccountCapability,
  type AdminPermission,
} from "@skillsphere/shared-types";
import { ShieldAlert } from "lucide-react";
import { LinkButton } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { LoadingPage } from "@/pages/public/LoadingPage";
import { useAuthStore } from "@/store/authStore";
import { resolveRoleHomePath } from "@/utils/courseFormat";

interface ProtectedRouteProps {
  children: ReactNode;
  requiredCapability?: AccountCapability;
  requireAdmin?: boolean;
  requiredPermission?: AdminPermission;
}

export function ProtectedRoute({
  children,
  requiredCapability,
  requireAdmin = false,
  requiredPermission,
}: ProtectedRouteProps) {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const isInitialized = useAuthStore((state) => state.isInitialized);

  if (!isInitialized) {
    return <LoadingPage />;
  }

  if (!user || !accessToken) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  const missingCapability = requiredCapability && !user.capabilities[requiredCapability];
  const missingAdmin =
    (requireAdmin || Boolean(requiredPermission)) && !isPrivilegedAdminRole(user.adminRole);
  const missingPermission =
    Boolean(requiredPermission) && !hasAdminPermission(user, requiredPermission!);

  if (missingCapability || missingAdmin || missingPermission) {
    const fallbackHome = resolveRoleHomePath(user);
    const fallbackLabel = isPrivilegedAdminRole(user.adminRole)
      ? "Return to Admin Panel"
      : user.capabilities.teacher
        ? "Return to Teacher Dashboard"
        : "Return to Student Dashboard";
    const reasonText = missingPermission
      ? `Your administrator account lacks the '${requiredPermission}' permission required for this section.`
      : missingAdmin
        ? "Administrator privileges are required to view the centralized Admin Panel."
        : "Your current account permissions do not allow access to this workspace.";

    return (
      <Container className="flex min-h-[60vh] max-w-lg flex-col items-center justify-center py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
          403 • Unauthorized
        </p>
        <h1 className="mt-1 text-2xl font-bold text-text-main">Access Restricted</h1>
        <p className="mt-2 text-sm text-text-secondary">{reasonText}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <LinkButton to={fallbackHome} variant="primary">
            {fallbackLabel}
          </LinkButton>
          {fallbackHome !== "/" ? (
            <LinkButton to="/" variant="outline">
              Home
            </LinkButton>
          ) : null}
        </div>
      </Container>
    );
  }

  return <>{children}</>;
}
