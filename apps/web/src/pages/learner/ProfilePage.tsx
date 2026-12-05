import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import type { AuthSessionDto, MfaSetupPayload } from "@skillsphere/shared-types";
import {
  changePasswordSchema,
  type ChangePasswordInput,
  mfaDisableSchema,
  mfaVerifyCodeSchema,
  updateProfileSchema,
  type UpdateProfileInput,
} from "@skillsphere/validation";
import { KeyRound, Laptop, LogOut, Save, ShieldCheck, Trash2 } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Textarea } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import {
  changeUserPassword,
  disableMfa,
  enableMfa,
  fetchActiveSessions,
  logoutAllSessions,
  revokeActiveSession,
  setupMfa,
  updateUserProfile,
} from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const clearSession = useAuthStore((state) => state.clearSession);

  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [sessions, setSessions] = useState<AuthSessionDto[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  const [mfaSetup, setMfaSetup] = useState<MfaSetupPayload | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaDisablePassword, setMfaDisablePassword] = useState("");
  const [mfaBackupCodesShown, setMfaBackupCodesShown] = useState<string[] | null>(null);
  const [mfaNotice, setMfaNotice] = useState<string | null>(null);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaBusy, setMfaBusy] = useState(false);

  const profileForm = useForm<UpdateProfileInput>({
    defaultValues: {
      fullName: user?.fullName ?? "",
      headline: user?.headline ?? "",
      bio: user?.bio ?? "",
      timezone: user?.timezone ?? "UTC",
      preferredLanguage: user?.preferredLanguage ?? "en",
      avatarUrl: user?.avatarUrl ?? "",
    },
  });

  const passwordForm = useForm<ChangePasswordInput>({
    defaultValues: {
      currentPassword: "",
      newPassword: "",
    },
  });

  useEffect(() => {
    let active = true;
    fetchActiveSessions()
      .then((list) => {
        if (active) setSessions(list);
      })
      .catch(() => {
        if (active) setSessions([]);
      })
      .finally(() => {
        if (active) setSessionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!user) {
    return null;
  }

  const handleSaveProfile = async (values: UpdateProfileInput) => {
    setProfileNotice(null);
    setProfileError(null);
    const parsed = updateProfileSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof UpdateProfileInput | undefined;
        if (field) {
          profileForm.setError(field, { type: "manual", message: issue.message });
        }
      }
      return;
    }

    setIsSavingProfile(true);
    try {
      const updated = await updateUserProfile(parsed.data);
      setUser(updated);
      setProfileNotice("Profile updated successfully.");
    } catch (error) {
      setProfileError(
        error instanceof ApiClientError ? error.message : "Failed to update profile.",
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (values: ChangePasswordInput) => {
    setPasswordNotice(null);
    setPasswordError(null);
    const parsed = changePasswordSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof ChangePasswordInput | undefined;
        if (field) {
          passwordForm.setError(field, { type: "manual", message: issue.message });
        }
      }
      return;
    }

    setIsChangingPassword(true);
    try {
      const msg = await changeUserPassword(parsed.data);
      passwordForm.reset();
      setPasswordNotice(msg);
      const refreshedSessions = await fetchActiveSessions();
      setSessions(refreshedSessions);
    } catch (error) {
      setPasswordError(
        error instanceof ApiClientError ? error.message : "Failed to change password.",
      );
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleRevokeSession = async (sessionId: string, isCurrent: boolean) => {
    await revokeActiveSession(sessionId);
    if (isCurrent) {
      clearSession();
      navigate("/login", { replace: true });
      return;
    }
    setSessions((prev) => prev.filter((item) => item.id !== sessionId));
  };

  const handleLogoutAll = async () => {
    await logoutAllSessions();
    clearSession();
    navigate("/login", { replace: true });
  };

  const handleStartMfaSetup = async () => {
    setMfaNotice(null);
    setMfaError(null);
    setMfaBusy(true);
    try {
      const payload = await setupMfa();
      setMfaSetup(payload);
      setMfaBackupCodesShown(null);
    } catch (error) {
      setMfaError(error instanceof ApiClientError ? error.message : "Could not start MFA setup.");
    } finally {
      setMfaBusy(false);
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaNotice(null);
    setMfaError(null);
    const parsed = mfaVerifyCodeSchema.safeParse({ code: mfaCode.trim() });
    if (!parsed.success) {
      setMfaError(parsed.error.issues[0]?.message ?? "Enter your 6-digit code.");
      return;
    }
    setMfaBusy(true);
    try {
      const res = await enableMfa(parsed.data);
      setUser(res.user);
      setMfaSetup(null);
      setMfaCode("");
      setMfaBackupCodesShown(res.backupCodes);
      setMfaNotice("Two-factor authentication is now enabled. Save your backup codes securely.");
    } catch (error) {
      setMfaError(error instanceof ApiClientError ? error.message : "Failed to verify MFA code.");
    } finally {
      setMfaBusy(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaNotice(null);
    setMfaError(null);
    const parsed = mfaDisableSchema.safeParse({
      currentPassword: mfaDisablePassword,
      code: mfaCode.trim(),
    });
    if (!parsed.success) {
      setMfaError(parsed.error.issues[0]?.message ?? "Provide your password and code.");
      return;
    }
    setMfaBusy(true);
    try {
      const updated = await disableMfa(parsed.data);
      setUser(updated);
      setMfaCode("");
      setMfaDisablePassword("");
      setMfaBackupCodesShown(null);
      setMfaNotice("Two-factor authentication has been disabled.");
    } catch (error) {
      setMfaError(error instanceof ApiClientError ? error.message : "Failed to disable MFA.");
    } finally {
      setMfaBusy(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Profile & Security Settings"
        description="Update your SkillSphere profile, change your password, and manage active sessions."
      />

      <section className="border-b border-border-subtle bg-surface-card py-12">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="Account Settings"
            eyebrowTone="teal"
            title="Profile & Session Security"
            description={`Signed in as ${user.email}`}
          />
        </Container>
      </section>

      <section className="py-10 sm:py-12">
        <Container className="grid gap-8 lg:grid-cols-12">
          {/* Profile Form */}
          <div className="space-y-8 lg:col-span-7">
            <Card className="p-6 sm:p-8">
              <CardContent className="p-0">
                <h2 className="text-lg font-bold text-text-main">Profile Information</h2>
                <p className="mt-1 text-sm text-text-secondary">
                  Keep your public name, headline, and bio up to date.
                </p>

                {profileNotice ? (
                  <div
                    role="status"
                    className="mt-4 rounded-xl border border-brand-accent/30 bg-brand-accent/10 px-4 py-3 text-sm text-teal-800"
                  >
                    {profileNotice}
                  </div>
                ) : null}
                {profileError ? (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {profileError}
                  </div>
                ) : null}

                <form
                  onSubmit={profileForm.handleSubmit(handleSaveProfile)}
                  noValidate
                  className="mt-5 space-y-4"
                >
                  <Input
                    label="Full name"
                    required
                    error={profileForm.formState.errors.fullName?.message}
                    {...profileForm.register("fullName")}
                  />
                  <Input
                    label="Headline"
                    placeholder="Full-Stack Learner & Systems Builder"
                    error={profileForm.formState.errors.headline?.message}
                    {...profileForm.register("headline")}
                  />
                  <Textarea
                    label="Bio"
                    rows={4}
                    placeholder="Tell educators and peers what you are learning…"
                    error={profileForm.formState.errors.bio?.message}
                    {...profileForm.register("bio")}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Timezone"
                      error={profileForm.formState.errors.timezone?.message}
                      {...profileForm.register("timezone")}
                    />
                    <Input
                      label="Preferred language"
                      error={profileForm.formState.errors.preferredLanguage?.message}
                      {...profileForm.register("preferredLanguage")}
                    />
                  </div>
                  <Input
                    label="Avatar URL"
                    placeholder="https://example.com/avatar.png"
                    error={profileForm.formState.errors.avatarUrl?.message}
                    {...profileForm.register("avatarUrl")}
                  />

                  <div className="flex justify-end pt-2">
                    <Button type="submit" variant="primary" disabled={isSavingProfile}>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      {isSavingProfile ? "Saving…" : "Save Profile"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Change Password */}
            <Card className="p-6 sm:p-8">
              <CardContent className="p-0">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="h-5 w-5 text-brand-primary" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-text-main">Change Password</h2>
                </div>
                <p className="mt-1 text-sm text-text-secondary">
                  Changing your password automatically revokes other active sessions.
                </p>

                {passwordNotice ? (
                  <div
                    role="status"
                    className="mt-4 rounded-xl border border-brand-accent/30 bg-brand-accent/10 px-4 py-3 text-sm text-teal-800"
                  >
                    {passwordNotice}
                  </div>
                ) : null}
                {passwordError ? (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {passwordError}
                  </div>
                ) : null}

                <form
                  onSubmit={passwordForm.handleSubmit(handleChangePassword)}
                  noValidate
                  className="mt-5 space-y-4"
                >
                  <Input
                    label="Current password"
                    type="password"
                    required
                    error={passwordForm.formState.errors.currentPassword?.message}
                    {...passwordForm.register("currentPassword")}
                  />
                  <Input
                    label="New password"
                    type="password"
                    required
                    hint="Minimum 8 characters with uppercase, lowercase, number, and symbol."
                    error={passwordForm.formState.errors.newPassword?.message}
                    {...passwordForm.register("newPassword")}
                  />
                  <div className="flex justify-end pt-2">
                    <Button type="submit" variant="outline" disabled={isChangingPassword}>
                      {isChangingPassword ? "Updating…" : "Update Password"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Two-Factor Authentication */}
            <Card className="p-6 sm:p-8">
              <CardContent className="p-0 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-brand-primary" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-text-main">
                      Two-Factor Authentication (TOTP MFA)
                    </h2>
                  </div>
                  <Badge tone={user.mfaEnabled ? "teal" : "neutral"}>
                    {user.mfaEnabled ? "Active" : "Not Enabled"}
                  </Badge>
                </div>
                <p className="text-sm text-text-secondary">
                  Add authenticator app verification (recommended for Platform Owners, Admins, and
                  Educators).
                </p>

                {mfaNotice ? (
                  <div
                    role="status"
                    className="rounded-xl border border-brand-accent/30 bg-brand-accent/10 px-4 py-3 text-sm text-teal-800"
                  >
                    {mfaNotice}
                  </div>
                ) : null}
                {mfaError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {mfaError}
                  </div>
                ) : null}

                {mfaBackupCodesShown ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                    <p className="font-bold">Recovery Backup Codes (save offline now):</p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono">
                      {mfaBackupCodesShown.map((code) => (
                        <span key={code} className="rounded bg-white px-2 py-1 text-center">
                          {code}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {user.mfaEnabled ? (
                  <form
                    onSubmit={handleDisableMfa}
                    className="space-y-3 border-t border-border-subtle pt-4"
                  >
                    <p className="text-xs font-semibold text-text-main">
                      To disable 2FA, confirm your password and a valid authenticator/backup code:
                    </p>
                    <Input
                      label="Current password"
                      type="password"
                      value={mfaDisablePassword}
                      onChange={(e) => setMfaDisablePassword(e.target.value)}
                      required
                    />
                    <Input
                      label="6-digit authenticator or backup code"
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      required
                    />
                    <div className="flex justify-end">
                      <Button type="submit" variant="outline" size="sm" disabled={mfaBusy}>
                        {mfaBusy ? "Disabling..." : "Disable 2FA"}
                      </Button>
                    </div>
                  </form>
                ) : mfaSetup ? (
                  <form
                    onSubmit={handleEnableMfa}
                    className="space-y-3 border-t border-border-subtle pt-4"
                  >
                    <div className="rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs space-y-1">
                      <p className="font-semibold text-text-main">
                        1. Add this setup key to Google Authenticator, 1Password, or Authy:
                      </p>
                      <p className="break-all font-mono text-brand-primary">{mfaSetup.secret}</p>
                    </div>
                    <Input
                      label="2. Enter the 6-digit code shown in your app"
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      placeholder="123456"
                      required
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setMfaSetup(null)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary" size="sm" disabled={mfaBusy}>
                        {mfaBusy ? "Verifying..." : "Confirm & Activate 2FA"}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={mfaBusy}
                      onClick={() => void handleStartMfaSetup()}
                    >
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      {mfaBusy ? "Generating..." : "Enable 2FA Authenticator"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Active Sessions */}
          <div className="lg:col-span-5">
            <Card className="p-6 sm:p-8">
              <CardContent className="p-0">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-text-main">Active Sessions</h2>
                  <Button variant="ghost" size="sm" onClick={handleLogoutAll}>
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign Out All
                  </Button>
                </div>
                <p className="mt-1 text-sm text-text-secondary">
                  Review devices holding active refresh sessions for your account.
                </p>

                <div className="mt-5 space-y-3">
                  {sessionsLoading ? (
                    <p className="text-sm text-text-secondary">Loading active sessions…</p>
                  ) : sessions.length === 0 ? (
                    <p className="text-sm text-text-secondary">No active sessions found.</p>
                  ) : (
                    sessions.map((session) => (
                      <div
                        key={session.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Laptop
                              className="h-4 w-4 shrink-0 text-brand-secondary"
                              aria-hidden="true"
                            />
                            <span className="truncate text-xs font-semibold text-text-main">
                              {session.ipAddress}
                            </span>
                            {session.isCurrent ? <Badge tone="teal">Current</Badge> : null}
                          </div>
                          <p className="mt-1 truncate text-xs text-text-secondary">
                            {session.userAgent}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRevokeSession(session.id, session.isCurrent)}
                          aria-label={`Revoke session ${session.id}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-surface-card text-text-secondary hover:border-red-300 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </Container>
      </section>
    </>
  );
}
