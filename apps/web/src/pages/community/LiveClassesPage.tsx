import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import type { LiveSessionDto, LiveSessionJoinPayloadDto } from "@skillsphere/shared-types";
import { CalendarClock, CheckCircle2, ExternalLink, Users, Video, X } from "lucide-react";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select } from "@/components/ui/FormControls";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useRealtimeSocket } from "@/hooks/useRealtimeSocket";
import { ApiClientError } from "@/services/apiClient";
import {
  cancelLiveRegistration,
  joinLiveSession,
  listLiveSessions,
  registerForLiveSession,
} from "@/services/communityService";
import { useAuthStore } from "@/store/authStore";
import { formatDateTime } from "@/utils/dateTime";

type SessionFilter = "all" | "enrolled" | "public_free" | "mine";

const STATUS_BADGE_TONE: Record<LiveSessionDto["status"], "blue" | "teal" | "neutral" | "amber"> = {
  scheduled: "blue",
  live: "teal",
  ended: "neutral",
  cancelled: "amber",
};

export function LiveClassesPage() {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const [filter, setFilter] = useState<SessionFilter>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "scheduled" | "live" | "ended">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sessions, setSessions] = useState<LiveSessionDto[]>([]);
  const [joinedRoom, setJoinedRoom] = useState<LiveSessionJoinPayloadDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const items = await listLiveSessions({ filter, status: "all" });
      setSessions(items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load live sessions.");
    } finally {
      setIsLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useRealtimeSocket({
    onLiveStatusChanged: () => {
      void loadSessions();
    },
  });

  const handleRegister = async (sessionId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(sessionId);
    try {
      await registerForLiveSession(sessionId);
      setNotice("Seat reserved! You can join once the instructor starts the session.");
      await loadSessions();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Registration failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (sessionId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(sessionId);
    try {
      await cancelLiveRegistration(sessionId);
      if (joinedRoom?.session.id === sessionId) {
        setJoinedRoom(null);
      }
      setNotice("Registration cancelled.");
      await loadSessions();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not cancel registration.");
    } finally {
      setBusyId(null);
    }
  };

  const handleJoin = async (sessionId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(sessionId);
    try {
      const payload = await joinLiveSession(sessionId);
      setJoinedRoom(payload);
      setNotice("Attendance recorded. Your authorized live classroom link is ready below.");
      await loadSessions();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Unable to join live room.");
    } finally {
      setBusyId(null);
    }
  };

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (s.teacherName ?? "").toLowerCase().includes(q) ||
        (s.courseTitle ?? "").toLowerCase().includes(q)
      );
    });
  }, [sessions, statusFilter, searchQuery]);

  return (
    <>
      <PageMeta
        title="Live Classes & Office Hours"
        description="Browse interactive live workshops, reserve your seat, join classrooms, and review recordings."
      />

      <section className="border-b border-border-subtle bg-surface-card py-10">
        <Container>
          <SectionHeading
            as="h1"
            eyebrow="SkillSphere Live"
            eyebrowTone="violet"
            title="Live Classes & Office Hours"
            description="Reserve seats for upcoming workshops, join instructor-led classrooms, and catch up with session recordings."
          />

          <div
            className="mt-6 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Live session filters"
          >
            {(
              [
                { id: "all", label: "All Sessions" },
                { id: "public_free", label: "Open Free Sessions" },
                ...(user
                  ? [
                      { id: "enrolled" as const, label: "My Courses" },
                      { id: "mine" as const, label: "My Registrations" },
                    ]
                  : []),
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => {
                  setJoinedRoom(null);
                  setFilter(tab.id);
                }}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  filter === tab.id
                    ? "border-brand-primary bg-brand-primary text-white"
                    : "border-border-subtle bg-surface-bg text-text-secondary hover:text-text-main"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <Input
                label="Search live classes"
                type="search"
                placeholder="Search classes, topics, or instructors..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="sm:col-span-4">
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | "scheduled" | "live" | "ended")
                }
              >
                <option value="all">All Statuses</option>
                <option value="live">Live Now</option>
                <option value="scheduled">Upcoming / Scheduled</option>
                <option value="ended">Past &amp; Recordings</option>
              </Select>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-8 sm:py-10">
        <Container className="space-y-6">
          {notice ? (
            <div
              role="status"
              className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
            >
              {notice}
            </div>
          ) : null}
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          ) : null}

          {joinedRoom ? (
            <Card className="border-teal-300 bg-teal-50/70 dark:border-teal-800/60 dark:bg-teal-950/35">
              <CardContent className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="teal">Attendance Recorded</Badge>
                    <span className="text-xs font-semibold text-teal-900 dark:text-teal-200">
                      Provider: {joinedRoom.providerName} • Room: {joinedRoom.externalRoomId}
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-text-main">
                    {joinedRoom.session.title}
                  </h2>
                  <p className="mt-1 break-all text-xs text-text-secondary">
                    Authorized Join Link: {joinedRoom.joinUrl}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={joinedRoom.joinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-primary px-4 py-2.5 text-xs font-semibold text-white hover:opacity-95"
                  >
                    Open Live Room
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Dismiss room link"
                    onClick={() => setJoinedRoom(null)}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {isLoading ? (
            <Card>
              <CardContent className="text-sm text-text-secondary">
                Loading live schedule...
              </CardContent>
            </Card>
          ) : filteredSessions.length === 0 ? (
            <Card>
              <CardContent className="text-sm text-text-secondary">
                No live classes match this filter right now. Check back soon or switch filters.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {filteredSessions.map((session) => {
                const isFull = session.registeredCount >= session.maxSeats;

                return (
                  <Card key={session.id}>
                    <CardContent className="space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={STATUS_BADGE_TONE[session.status]}>{session.status}</Badge>
                            <Badge tone="neutral">
                              {session.accessMode === "enrolled_only"
                                ? "Course Enrolled"
                                : "Open Free"}
                            </Badge>
                          </div>
                          <h2 className="pt-1 text-base font-bold text-text-main">
                            {session.title}
                          </h2>
                          <p className="text-xs text-text-secondary">
                            Host: {session.teacherName ?? "Instructor"}
                            {session.courseTitle ? ` • ${session.courseTitle}` : ""}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-text-secondary">
                        {session.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarClock className="h-3.5 w-3.5 text-brand-primary" />
                          {formatDateTime(session.scheduledStartAt, {
                            timeZone: user?.timezone,
                            language: user?.preferredLanguage,
                          })}{" "}
                          ({session.durationMinutes}m · {user?.timezone ?? "UTC"})
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-brand-primary" />
                          {session.registeredCount} / {session.maxSeats} seats
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                        {!user ? (
                          <LinkButton
                            to="/login"
                            state={{ from: location }}
                            variant="outline"
                            size="sm"
                          >
                            Sign In to Register
                          </LinkButton>
                        ) : session.status === "ended" ? (
                          session.recordingUrl ? (
                            <a
                              href={session.recordingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary hover:underline"
                            >
                              <Video className="h-3.5 w-3.5" aria-hidden="true" />
                              Watch Recording
                            </a>
                          ) : (
                            <span className="text-xs text-text-secondary">Session ended</span>
                          )
                        ) : session.status === "cancelled" ? (
                          <span className="text-xs font-medium text-amber-800">
                            Session cancelled
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {session.isRegistered ? (
                              <>
                                <Badge tone="teal">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Registered
                                </Badge>
                                <Button
                                  type="button"
                                  variant="primary"
                                  size="sm"
                                  disabled={busyId === session.id || session.status !== "live"}
                                  title={
                                    session.status !== "live"
                                      ? "Join becomes active when the instructor starts the session"
                                      : undefined
                                  }
                                  onClick={() => void handleJoin(session.id)}
                                >
                                  {session.status === "live"
                                    ? "Join Live Room"
                                    : "Starts When Live"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={busyId === session.id}
                                  onClick={() => void handleCancel(session.id)}
                                >
                                  Cancel Seat
                                </Button>
                              </>
                            ) : (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                disabled={isFull || busyId === session.id}
                                onClick={() => void handleRegister(session.id)}
                              >
                                {isFull ? "Session Full" : "Reserve Seat"}
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
