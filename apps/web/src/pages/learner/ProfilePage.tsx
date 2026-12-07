import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  isPrivilegedAdminRole,
  isSuperAdminRole,
  type AuthSessionDto,
  type MfaSetupPayload,
  type SupportedUiLanguage,
  type ThemePreference,
} from "@skillsphere/shared-types";
import {
  changePasswordSchema,
  type ChangePasswordInput,
  mfaDisableSchema,
  mfaVerifyCodeSchema,
  updateProfileSchema,
  type UpdateProfileInput,
} from "@skillsphere/validation";
import {
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Globe2,
  ImagePlus,
  KeyRound,
  Laptop,
  LogOut,
  MailCheck,
  MailWarning,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useI18n } from "@/i18n/I18nProvider";
import { LANGUAGE_META } from "@/i18n/translations";
import { ApiClientError } from "@/services/apiClient";
import {
  changeUserPassword,
  disableMfa,
  enableMfa,
  fetchActiveSessions,
  logoutAllSessions,
  removeProfileAvatar,
  resendVerificationEmail,
  revokeActiveSession,
  revokeOtherSessions,
  setupMfa,
  updateUserProfile,
  uploadProfileAvatar,
} from "@/services/authService";
import { useAuthStore } from "@/store/authStore";
import {
  detectLocalTimeZone,
  formatDateOnly,
  formatDateTime,
  getSupportedTimeZones,
  parseUserAgentSummary,
} from "@/utils/dateTime";

type SessionConfirmAction =
  { kind: "single"; session: AuthSessionDto } | { kind: "others"; count: number } | { kind: "all" };

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);

export function ProfilePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedSection = searchParams.get("section");
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const clearSession = useAuthStore((state) => state.clearSession);
  const { language: activeUiLang, setLanguage: setUiLanguage, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const securitySectionRef = useRef<HTMLDivElement>(null);

  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<string | null>(null);

  const [prefsTimezone, setPrefsTimezone] = useState(user?.timezone || "UTC");
  const [prefsLanguage, setPrefsLanguage] = useState<SupportedUiLanguage>(
    user?.preferredLanguage === "hi" || user?.preferredLanguage === "es"
      ? user.preferredLanguage
      : "en",
  );
  const [prefsTheme, setPrefsTheme] = useState<ThemePreference>(user?.themePreference ?? "system");
  const [notifAnnouncements, setNotifAnnouncements] = useState(
    user?.notificationPreferences?.emailAnnouncements ?? true,
  );
  const [notifCourseUpdates, setNotifCourseUpdates] = useState(
    user?.notificationPreferences?.courseUpdates ?? true,
  );
  const [notifSecurityAlerts, setNotifSecurityAlerts] = useState(
    user?.notificationPreferences?.securityAlerts ?? true,
  );
  const [privacyShowProfile, setPrivacyShowProfile] = useState(
    user?.privacyPreferences?.showProfileInCourses ?? true,
  );
  const [privacyPublicCerts, setPrivacyPublicCerts] = useState(
    user?.privacyPreferences?.showAchievementsPublicly ?? true,
  );
  const [privacyAllowDms, setPrivacyAllowDms] = useState(
    user?.privacyPreferences?.allowDirectMessages ?? true,
  );
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);
  const [prefsError, setPrefsError] = useState<string | null>(null);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  const [verificationBusy, setVerificationBusy] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);

  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [sessions, setSessions] = useState<AuthSessionDto[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionConfirm, setSessionConfirm] = useState<SessionConfirmAction | null>(null);
  const [sessionActionBusy, setSessionActionBusy] = useState(false);

  const [mfaSetup, setMfaSetup] = useState<MfaSetupPayload | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaDisablePassword, setMfaDisablePassword] = useState("");
  const [mfaBackupCodesShown, setMfaBackupCodesShown] = useState<string[] | null>(null);
  const [mfaNotice, setMfaNotice] = useState<string | null>(null);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);

  const allTimeZones = useMemo(() => getSupportedTimeZones(), []);

  const profileForm = useForm<UpdateProfileInput>({
    defaultValues: {
      fullName: user?.fullName ?? "",
      phone: user?.phone ?? "",
      headline: user?.headline ?? "",
      bio: user?.bio ?? "",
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
    if (!user) return;
    profileForm.reset({
      fullName: user.fullName,
      phone: user.phone ?? "",
      headline: user.headline,
      bio: user.bio,
      avatarUrl: user.avatarUrl ?? "",
    });
    setPrefsTimezone(user.timezone || "UTC");
    setPrefsLanguage(
      user.preferredLanguage === "hi" || user.preferredLanguage === "es"
        ? user.preferredLanguage
        : "en",
    );
    setPrefsTheme(user.themePreference ?? "system");
    setNotifAnnouncements(user.notificationPreferences?.emailAnnouncements ?? true);
    setNotifCourseUpdates(user.notificationPreferences?.courseUpdates ?? true);
    setNotifSecurityAlerts(user.notificationPreferences?.securityAlerts ?? true);
    setPrivacyShowProfile(user.privacyPreferences?.showProfileInCourses ?? true);
    setPrivacyPublicCerts(user.privacyPreferences?.showAchievementsPublicly ?? true);
    setPrivacyAllowDms(user.privacyPreferences?.allowDirectMessages ?? true);
  }, [user, profileForm]);

  useEffect(() => {
    return () => {
      if (pendingAvatarPreview) {
        URL.revokeObjectURL(pendingAvatarPreview);
      }
    };
  }, [pendingAvatarPreview]);

  useEffect(() => {
    if (requestedSection === "security" && securitySectionRef.current) {
      securitySectionRef.current.scrollIntoView?.({ behavior: "smooth", block: "start" });
    }
  }, [requestedSection]);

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

  const accountRoleLabel = isSuperAdminRole(user.adminRole)
    ? "Super Admin"
    : isPrivilegedAdminRole(user.adminRole)
      ? "Administrator"
      : user.capabilities.teacher
        ? "Teacher & Learner"
        : "Student";

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;
  const langMeta = LANGUAGE_META[prefsLanguage];

  const handleSaveProfile = async (values: UpdateProfileInput) => {
    setProfileNotice(null);
    setProfileError(null);
    const parsed = updateProfileSchema.safeParse({
      fullName: values.fullName,
      phone: values.phone,
      headline: values.headline,
      bio: values.bio,
      avatarUrl: values.avatarUrl,
    });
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

  const clearPendingAvatarPreview = () => {
    if (pendingAvatarPreview) {
      URL.revokeObjectURL(pendingAvatarPreview);
    }
    setPendingAvatarPreview(null);
    setPendingAvatarFile(null);
  };

  const handleAvatarFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setProfileNotice(null);
    setProfileError(null);

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setProfileError("Unsupported image format. Please choose a PNG, JPEG, or WEBP file.");
      return;
    }
    if (file.size <= 0) {
      setProfileError("Selected image file appears to be empty.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setProfileError("Profile photo must not exceed 5 MB.");
      return;
    }

    if (pendingAvatarPreview) {
      URL.revokeObjectURL(pendingAvatarPreview);
    }
    setPendingAvatarFile(file);
    setPendingAvatarPreview(URL.createObjectURL(file));
    setProfileNotice("Preview ready. Click 'Save Photo' to apply this profile picture.");
  };

  const handleConfirmAvatarUpload = async () => {
    if (!pendingAvatarFile || avatarBusy) return;
    setProfileNotice(null);
    setProfileError(null);
    setAvatarBusy(true);
    try {
      const updated = await uploadProfileAvatar(pendingAvatarFile);
      setUser(updated);
      profileForm.setValue("avatarUrl", updated.avatarUrl ?? "");
      clearPendingAvatarPreview();
      setProfileNotice("Profile photo uploaded and saved across your account.");
    } catch (error) {
      setProfileError(
        error instanceof ApiClientError ? error.message : "Could not upload profile photo.",
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setProfileNotice(null);
    setProfileError(null);
    clearPendingAvatarPreview();
    setAvatarBusy(true);
    try {
      const updated = await removeProfileAvatar();
      setUser(updated);
      profileForm.setValue("avatarUrl", "");
      setProfileNotice("Profile photo removed.");
    } catch (error) {
      setProfileError(
        error instanceof ApiClientError ? error.message : "Could not remove profile photo.",
      );
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrefsNotice(null);
    setPrefsError(null);

    const parsed = updateProfileSchema.safeParse({
      timezone: prefsTimezone,
      preferredLanguage: prefsLanguage,
      themePreference: prefsTheme,
      notificationPreferences: {
        emailAnnouncements: notifAnnouncements,
        courseUpdates: notifCourseUpdates,
        securityAlerts: notifSecurityAlerts,
      },
      privacyPreferences: {
        showProfileInCourses: privacyShowProfile,
        showAchievementsPublicly: privacyPublicCerts,
        allowDirectMessages: privacyAllowDms,
      },
    });
    if (!parsed.success) {
      setPrefsError(parsed.error.issues[0]?.message ?? "Please check preference values.");
      return;
    }

    setIsSavingPrefs(true);
    try {
      const updated = await updateUserProfile(parsed.data);
      setUser(updated);
      setUiLanguage(prefsLanguage);
      setPrefsNotice("Language, timezone, theme, notification, and privacy settings saved.");
    } catch (error) {
      setPrefsError(
        error instanceof ApiClientError ? error.message : "Could not save preferences.",
      );
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleResendVerification = async () => {
    setVerificationBusy(true);
    setVerificationStatus(null);
    try {
      const msg = await resendVerificationEmail({ email: user.email });
      setVerificationStatus(msg);
    } catch (error) {
      setVerificationStatus(
        error instanceof ApiClientError ? error.message : "Unable to dispatch verification email.",
      );
    } finally {
      setVerificationBusy(false);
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

  const executeConfirmedSessionAction = async () => {
    if (!sessionConfirm) return;
    setSessionNotice(null);
    setSessionError(null);
    setSessionActionBusy(true);
    try {
      if (sessionConfirm.kind === "single") {
        await revokeActiveSession(sessionConfirm.session.id);
        if (sessionConfirm.session.isCurrent) {
          clearSession();
          navigate("/login", { replace: true });
          return;
        }
        setSessions((prev) => prev.filter((item) => item.id !== sessionConfirm.session.id));
        setSessionNotice("Selected device session has been signed out.");
      } else if (sessionConfirm.kind === "others") {
        await revokeOtherSessions();
        setSessions((prev) => prev.filter((item) => item.isCurrent));
        setSessionNotice("All other active device sessions have been signed out.");
      } else {
        await logoutAllSessions();
        clearSession();
        navigate("/login", { replace: true });
        return;
      }
      setSessionConfirm(null);
    } catch (error) {
      setSessionError(
        error instanceof ApiClientError ? error.message : "Session action failed. Please retry.",
      );
      setSessionConfirm(null);
    } finally {
      setSessionActionBusy(false);
    }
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
        description="Manage your SkillSphere profile, photo, language, timezone, password, 2FA, and active sessions."
      />

      <section className="border-b border-border-subtle bg-surface-card py-12">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow={t("profile.eyebrow", "Account Settings")}
            eyebrowTone="teal"
            title={t("profile.pageTitle", "Profile & Session Security")}
            description={`Signed in as ${user.fullName} (${user.email}) • ${accountRoleLabel}`}
          />
        </Container>
      </section>

      <section className="py-10 sm:py-12">
        <Container className="grid gap-8 lg:grid-cols-12">
          {/* Left Column: Profile, Preferences, Password & MFA */}
          <div className="space-y-8 lg:col-span-7">
            {/* 1. Personal Information & Avatar */}
            <Card className="p-6 sm:p-8">
              <CardContent className="p-0">
                <h2 className="text-lg font-bold text-text-main">
                  {t("profile.infoTitle", "Personal Information & Photo")}
                </h2>
                <p className="mt-1 text-sm text-text-secondary">
                  {t(
                    "profile.infoSubtitle",
                    "Keep your public name, phone, headline, bio, and profile photo up to date.",
                  )}
                </p>

                {/* Avatar Preview & Upload Controls */}
                <div className="mt-5 flex flex-wrap items-center gap-4 rounded-2xl border border-border-subtle bg-surface-bg p-4">
                  <UserAvatar
                    src={pendingAvatarPreview ?? user.avatarUrl}
                    name={user.fullName}
                    size="lg"
                    className="ring-2 ring-brand-primary/25"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-text-main">Profile Photo</p>
                      {pendingAvatarPreview ? (
                        <Badge tone="amber">Unsaved Preview</Badge>
                      ) : user.avatarUrl ? (
                        <Badge tone="teal">Saved</Badge>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-text-secondary">
                      PNG, JPEG, or WEBP up to 5 MB. Verified via server content inspection and
                      persisted to your account.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        aria-label="Upload profile photo"
                        className="hidden"
                        onChange={handleAvatarFileSelected}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={avatarBusy}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        {user.avatarUrl || pendingAvatarPreview
                          ? "Choose New Photo"
                          : "Choose Photo"}
                      </Button>
                      {pendingAvatarFile ? (
                        <>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={avatarBusy}
                            onClick={() => void handleConfirmAvatarUpload()}
                          >
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                            {avatarBusy ? "Uploading..." : "Save Photo"}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={avatarBusy}
                            onClick={clearPendingAvatarPreview}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : null}
                      {user.avatarUrl && !pendingAvatarFile ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={avatarBusy}
                          onClick={() => void handleRemoveAvatar()}
                        >
                          Remove Photo
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>

                {profileNotice ? (
                  <div
                    role="status"
                    className="mt-4 rounded-xl border border-brand-accent/30 bg-brand-accent/10 px-4 py-3 text-sm text-teal-800 dark:text-teal-200"
                  >
                    {profileNotice}
                  </div>
                ) : null}
                {profileError ? (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {profileError}
                  </div>
                ) : null}

                <form
                  onSubmit={profileForm.handleSubmit(handleSaveProfile)}
                  noValidate
                  className="mt-5 space-y-4"
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Full name"
                      required
                      error={profileForm.formState.errors.fullName?.message}
                      {...profileForm.register("fullName")}
                    />
                    <Input
                      label="Phone number"
                      placeholder="+91 98765 43210"
                      error={profileForm.formState.errors.phone?.message}
                      {...profileForm.register("phone")}
                    />
                  </div>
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
                  <Input
                    label="Avatar URL (optional external fallback)"
                    placeholder="https://example.com/avatar.png"
                    error={profileForm.formState.errors.avatarUrl?.message}
                    {...profileForm.register("avatarUrl")}
                  />

                  <div className="flex justify-end pt-2">
                    <Button type="submit" variant="primary" disabled={isSavingProfile}>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      {isSavingProfile ? "Saving…" : t("profile.saveBtn", "Save Profile")}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* 2. Language, Timezone & Experience Preferences */}
            <Card className="p-6 sm:p-8">
              <CardContent className="p-0">
                <div className="flex items-center gap-2.5">
                  <Globe2 className="h-5 w-5 text-brand-primary" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-text-main">
                    {t("profile.prefsTitle", "Language, Timezone & Experience Preferences")}
                  </h2>
                </div>
                <p className="mt-1 text-sm text-text-secondary">
                  {t(
                    "profile.prefsSubtitle",
                    "Dates across dashboards, live classes, and sessions adapt immediately to your timezone and language.",
                  )}
                </p>

                {prefsNotice ? (
                  <div
                    role="status"
                    className="mt-4 rounded-xl border border-brand-accent/30 bg-brand-accent/10 px-4 py-3 text-sm text-teal-800"
                  >
                    {prefsNotice}
                  </div>
                ) : null}
                {prefsError ? (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {prefsError}
                  </div>
                ) : null}

                <form onSubmit={handleSavePreferences} className="mt-5 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Select
                        label="Timezone (IANA)"
                        value={prefsTimezone}
                        onChange={(e) => setPrefsTimezone(e.target.value)}
                      >
                        {allTimeZones.map((tz) => (
                          <option key={tz} value={tz}>
                            {tz}
                          </option>
                        ))}
                      </Select>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] text-text-secondary">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          Local preview:{" "}
                          {formatDateTime(new Date(), {
                            timeZone: prefsTimezone,
                            language: prefsLanguage,
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPrefsTimezone(detectLocalTimeZone())}
                          className="text-[11px] font-semibold text-brand-primary hover:underline"
                        >
                          Auto-Detect
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Select
                        label="Preferred language"
                        value={prefsLanguage}
                        onChange={(e) => setPrefsLanguage(e.target.value as SupportedUiLanguage)}
                      >
                        <option value="en">English (en)</option>
                        <option value="hi">हिन्दी — Hindi (hi)</option>
                        <option value="es">Español — Spanish (es)</option>
                      </Select>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-secondary">
                        <Badge tone={prefsLanguage === "en" ? "teal" : "blue"}>
                          {langMeta.coverageBadge}
                        </Badge>
                        <span>{langMeta.coverageNote}</span>
                      </div>
                    </div>
                  </div>

                  <Select
                    label="Interface theme"
                    value={prefsTheme}
                    onChange={(e) => setPrefsTheme(e.target.value as ThemePreference)}
                  >
                    <option value="system">System Default (Follows OS setting)</option>
                    <option value="light">Light Mode</option>
                    <option value="dark">Dark Mode</option>
                  </Select>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                        Notification Preferences
                      </p>
                      <label className="flex items-center gap-2 text-xs text-text-main">
                        <input
                          type="checkbox"
                          checked={notifAnnouncements}
                          onChange={(e) => setNotifAnnouncements(e.target.checked)}
                        />
                        Platform announcements and product updates
                      </label>
                      <label className="flex items-center gap-2 text-xs text-text-main">
                        <input
                          type="checkbox"
                          checked={notifCourseUpdates}
                          onChange={(e) => setNotifCourseUpdates(e.target.checked)}
                        />
                        Course enrollment, certificate, and live class reminders
                      </label>
                      <label className="flex items-center gap-2 text-xs text-text-main">
                        <input
                          type="checkbox"
                          checked={notifSecurityAlerts}
                          onChange={(e) => setNotifSecurityAlerts(e.target.checked)}
                        />
                        Security alerts and new device sign-in notices
                      </label>
                    </div>

                    <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
                      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-text-secondary">
                        <Eye className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                        Privacy Settings
                      </p>
                      <label className="flex items-center gap-2 text-xs text-text-main">
                        <input
                          type="checkbox"
                          checked={privacyShowProfile}
                          onChange={(e) => setPrivacyShowProfile(e.target.checked)}
                        />
                        Show my profile name &amp; photo in course discussions
                      </label>
                      <label className="flex items-center gap-2 text-xs text-text-main">
                        <input
                          type="checkbox"
                          checked={privacyPublicCerts}
                          onChange={(e) => setPrivacyPublicCerts(e.target.checked)}
                        />
                        Allow public certificate verification lookup
                      </label>
                      <label className="flex items-center gap-2 text-xs text-text-main">
                        <input
                          type="checkbox"
                          checked={privacyAllowDms}
                          onChange={(e) => setPrivacyAllowDms(e.target.checked)}
                        />
                        Allow direct messages from teachers &amp; enrolled peers
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <Button type="submit" variant="primary" disabled={isSavingPrefs}>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      {isSavingPrefs ? "Saving…" : t("profile.savePrefsBtn", "Save Preferences")}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* 3. Change Password */}
            <div ref={securitySectionRef}>
              <Card className="p-6 sm:p-8">
                <CardContent className="p-0">
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="h-5 w-5 text-brand-primary" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-text-main">
                      {t("profile.passwordTitle", "Change Password")}
                    </h2>
                  </div>
                  <p className="mt-1 text-sm text-text-secondary">
                    Changing your password automatically revokes all other active device sessions.
                  </p>

                  {passwordNotice ? (
                    <div
                      role="status"
                      className="mt-4 rounded-xl border border-brand-accent/30 bg-brand-accent/10 px-4 py-3 text-sm text-teal-800 dark:text-teal-200"
                    >
                      {passwordNotice}
                    </div>
                  ) : null}
                  {passwordError ? (
                    <div
                      role="alert"
                      className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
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
            </div>

            {/* 4. Two-Factor Authentication */}
            <Card className="p-6 sm:p-8">
              <CardContent className="space-y-4 p-0">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 text-brand-primary" aria-hidden="true" />
                    <h2 className="text-lg font-bold text-text-main">
                      {t("profile.mfaTitle", "Two-Factor Authentication (TOTP MFA)")}
                    </h2>
                  </div>
                  <Badge tone={user.mfaEnabled ? "teal" : "neutral"}>
                    {user.mfaEnabled ? "Active" : "Not Enabled"}
                  </Badge>
                </div>
                <p className="text-sm text-text-secondary">
                  Protect your account using any standard TOTP authenticator app (Google
                  Authenticator, 1Password, Microsoft Authenticator, or Authy). When enabled,
                  signing in verifies both your password and a 6-digit rotating authenticator code
                  (or a single-use recovery backup code).
                </p>

                {mfaNotice ? (
                  <div
                    role="status"
                    className="rounded-xl border border-brand-accent/30 bg-brand-accent/10 px-4 py-3 text-sm text-teal-800 dark:text-teal-200"
                  >
                    {mfaNotice}
                  </div>
                ) : null}
                {mfaError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {mfaError}
                  </div>
                ) : null}

                {mfaBackupCodesShown ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <p className="font-bold">
                      Recovery Backup Codes (save offline now — shown once):
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono">
                      {mfaBackupCodesShown.map((code) => (
                        <span
                          key={code}
                          className="rounded border border-amber-200/70 bg-white px-2 py-1 text-center text-slate-900 dark:border-amber-800/60 dark:bg-slate-900 dark:text-amber-100"
                        >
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
                    <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs">
                      <p className="font-semibold text-text-main">
                        1. Add this secret key or otpauth URI to Google Authenticator, 1Password, or
                        Authy:
                      </p>
                      <p className="break-all font-mono text-brand-primary">{mfaSetup.secret}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <code className="max-w-full flex-1 truncate rounded bg-surface-card px-2 py-1 text-[10px] text-text-secondary">
                          {mfaSetup.otpauthUri}
                        </code>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            void navigator.clipboard?.writeText(mfaSetup.otpauthUri);
                            setCopiedUri(true);
                            setTimeout(() => setCopiedUri(false), 2000);
                          }}
                        >
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          {copiedUri ? "Copied" : "Copy URI"}
                        </Button>
                      </div>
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

          {/* Right Column: Account Info + Active Sessions */}
          <div className="space-y-8 lg:col-span-5">
            {/* Account Status & Verification */}
            <Card className="p-6 sm:p-8">
              <CardContent className="space-y-4 p-0">
                <h2 className="text-lg font-bold text-text-main">
                  {t("profile.accountInfoTitle", "Account Status & Identity")}
                </h2>
                <dl className="space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
                    <dt className="text-text-secondary">Email</dt>
                    <dd className="flex items-center gap-2 font-medium text-text-main">
                      <span>{user.email}</span>
                      <Badge tone={user.isEmailVerified ? "teal" : "amber"}>
                        {user.isEmailVerified ? (
                          <span className="inline-flex items-center gap-1">
                            <MailCheck className="h-3 w-3" aria-hidden="true" />
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <MailWarning className="h-3 w-3" aria-hidden="true" />
                            Unverified
                          </span>
                        )}
                      </Badge>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
                    <dt className="text-text-secondary">Account Role</dt>
                    <dd className="font-semibold text-text-main">{accountRoleLabel}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
                    <dt className="text-text-secondary">Subscription Plan</dt>
                    <dd className="uppercase font-semibold text-text-main">
                      {user.subscriptionTier ?? "free"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
                    <dt className="text-text-secondary">Member Since</dt>
                    <dd className="text-text-main">
                      {formatDateTime(user.createdAt, {
                        timeZone: user.timezone,
                        language: activeUiLang,
                      })}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-text-secondary">Last Sign-In</dt>
                    <dd className="text-text-main">
                      {user.lastLoginAt
                        ? formatDateTime(user.lastLoginAt, {
                            timeZone: user.timezone,
                            language: activeUiLang,
                          })
                        : "Current active session"}
                    </dd>
                  </div>
                </dl>

                {!user.isEmailVerified ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <p className="font-semibold">Email Verification Pending</p>
                    <p className="mt-1">
                      {verificationStatus ??
                        "Confirm your email address to protect account recovery and unlock educator applications."}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2.5"
                      disabled={verificationBusy}
                      onClick={() => void handleResendVerification()}
                    >
                      {verificationBusy ? "Sending..." : "Resend Verification Email"}
                    </Button>
                  </div>
                ) : (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-300">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Email address verified and active.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Active Sessions */}
            <Card className="p-6 sm:p-8">
              <CardContent className="p-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-text-main">
                      {t("profile.sessionsTitle", "Active Sessions & Connected Devices")}
                    </h2>
                    <Badge tone="neutral">{sessions.length}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {otherSessionsCount > 0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setSessionConfirm({ kind: "others", count: otherSessionsCount })
                        }
                      >
                        Sign Out Other Devices
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSessionConfirm({ kind: "all" })}
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      Sign Out All
                    </Button>
                  </div>
                </div>
                <p className="mt-1 text-xs text-text-secondary">
                  Browser/OS is parsed from the session user-agent and network IP comes from the
                  sign-in connection (city geolocation requires an external GeoIP provider).
                </p>

                {sessionNotice ? (
                  <div
                    role="status"
                    className="mt-3 rounded-xl border border-brand-accent/30 bg-brand-accent/10 px-3 py-2 text-xs text-teal-800 dark:text-teal-200"
                  >
                    {sessionNotice}
                  </div>
                ) : null}
                {sessionError ? (
                  <div
                    role="alert"
                    className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {sessionError}
                  </div>
                ) : null}

                <div className="mt-5 space-y-3">
                  {sessionsLoading ? (
                    <p className="text-sm text-text-secondary">Loading active sessions…</p>
                  ) : sessions.length === 0 ? (
                    <p className="text-sm text-text-secondary">No active sessions found.</p>
                  ) : (
                    sessions.map((session) => {
                      const ua = parseUserAgentSummary(session.userAgent);
                      return (
                        <div
                          key={session.id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Laptop
                                className="h-4 w-4 shrink-0 text-brand-secondary"
                                aria-hidden="true"
                              />
                              <span className="text-xs font-bold text-text-main">{ua.summary}</span>
                              {session.isCurrent ? <Badge tone="teal">Current Device</Badge> : null}
                            </div>
                            <p className="text-[11px] text-text-secondary">
                              IP Address:{" "}
                              <strong className="text-text-main">{session.ipAddress}</strong>
                            </p>
                            <p className="text-[11px] text-text-secondary">
                              Signed in:{" "}
                              {formatDateTime(session.createdAt, {
                                timeZone: user.timezone,
                                language: activeUiLang,
                              })}
                            </p>
                            <p className="text-[11px] text-text-secondary">
                              Last active:{" "}
                              {formatDateTime(session.lastUsedAt, {
                                timeZone: user.timezone,
                                language: activeUiLang,
                              })}{" "}
                              • Expires:{" "}
                              {formatDateOnly(session.expiresAt, {
                                timeZone: user.timezone,
                                language: activeUiLang,
                              })}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSessionConfirm({ kind: "single", session })}
                            aria-label={`Revoke session ${session.id}`}
                            title="Revoke session"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-surface-card text-text-secondary hover:border-red-300 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </Container>
      </section>

      {/* Session Action Confirmation Modal */}
      <Modal
        open={Boolean(sessionConfirm)}
        onClose={() => setSessionConfirm(null)}
        title="Confirm Session Revocation"
      >
        {sessionConfirm ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                {sessionConfirm.kind === "single"
                  ? sessionConfirm.session.isCurrent
                    ? "Signing out your current device will end this session immediately and return you to the login screen."
                    : `Sign out ${parseUserAgentSummary(sessionConfirm.session.userAgent).summary} (IP ${sessionConfirm.session.ipAddress})? Any active tokens on that device will stop working immediately.`
                  : sessionConfirm.kind === "others"
                    ? `Sign out all ${sessionConfirm.count} other connected device session(s) while keeping your current session signed in?`
                    : "Sign out every device—including this browser—and require a fresh sign-in everywhere?"}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSessionConfirm(null)}
                disabled={sessionActionBusy}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={sessionActionBusy}
                onClick={() => void executeConfirmedSessionAction()}
              >
                {sessionActionBusy ? "Revoking..." : "Confirm Sign Out"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
