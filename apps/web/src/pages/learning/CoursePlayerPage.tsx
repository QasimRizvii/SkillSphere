import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import type {
  AiAssessmentAssistDto,
  AiTutorMessageDto,
  AssessmentAttemptResultDto,
  AssessmentDto,
  CertificateDto,
  CourseDetailDto,
  CourseLessonDto,
  DiscussionThreadDto,
  EnrollmentDto,
  LearnerAssignmentViewDto,
  LessonProgressDto,
} from "@skillsphere/shared-types";
import {
  Award,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  FileText,
  Flag,
  FolderDown,
  HelpCircle,
  Lightbulb,
  MessageSquare,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Send,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import { CourseVideoPlayer } from "@/components/learning/CourseVideoPlayer";
import { PageMeta } from "@/components/common/PageMeta";
import { ErrorState } from "@/components/common/StateFeedback";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { useRealtimeSocket } from "@/hooks/useRealtimeSocket";
import { ApiClientError } from "@/services/apiClient";
import { requestAssessmentAssist, sendTutorMessage } from "@/services/aiService";
import {
  createCourseDiscussion,
  listCourseDiscussions,
  replyToCourseDiscussion,
  submitCommunityReport,
} from "@/services/communityService";
import {
  downloadCertificatePdf,
  downloadLearnerAssignmentAttachment,
  fetchLessonMediaBlob,
  getCoursePlayer,
  getLearnerAssessment,
  getLearnerAssignment,
  submitAssessmentAttempt,
  submitLearnerAssignment,
  updateLessonProgress,
} from "@/services/learningService";

export function CoursePlayerPage() {
  const { courseSlug } = useParams<{ courseSlug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchParamsRef = useRef(searchParams);
  useEffect(() => {
    searchParamsRef.current = searchParams;
  }, [searchParams]);

  const [course, setCourse] = useState<CourseDetailDto | null>(null);
  const [enrollment, setEnrollment] = useState<EnrollmentDto | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, LessonProgressDto>>({});
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [mediaRetryNonce, setMediaRetryNonce] = useState(0);
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved" | "queued">("idle");
  const pendingCheckpointRef = useRef<{
    courseId: string;
    lessonId: string;
    positionSeconds: number;
    deltaSeconds: number;
    videoDurationSeconds?: number;
  } | null>(null);

  const [assessment, setAssessment] = useState<AssessmentDto | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [selectedMultiAnswers, setSelectedMultiAnswers] = useState<Record<string, number[]>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<string, string>>({});
  const [quizStartedAt, setQuizStartedAt] = useState<string | null>(null);
  const [quizRemainingSeconds, setQuizRemainingSeconds] = useState<number | null>(null);
  const [attemptResult, setAttemptResult] = useState<AssessmentAttemptResultDto | null>(null);

  const [assignmentView, setAssignmentView] = useState<LearnerAssignmentViewDto | null>(null);
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [assignmentText, setAssignmentText] = useState("");
  const [assignmentFile, setAssignmentFile] = useState<File | null>(null);
  const [assignmentDownloading, setAssignmentDownloading] = useState(false);

  const [celebrationCert, setCelebrationCert] = useState<CertificateDto | null>(null);
  const [lessonMediaUrl, setLessonMediaUrl] = useState<string | null>(null);
  const [lessonMediaMime, setLessonMediaMime] = useState<string | null>(null);
  const [lessonMediaLoading, setLessonMediaLoading] = useState(false);
  const [lessonMediaError, setLessonMediaError] = useState<string | null>(null);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const aiPanelRef = useRef<HTMLDivElement>(null);
  const qaPanelRef = useRef<HTMLDivElement>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiMessagesByLesson, setAiMessagesByLesson] = useState<Record<string, AiTutorMessageDto[]>>(
    {},
  );
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDrawerError, setAiDrawerError] = useState<string | null>(null);
  const [assistMap, setAssistMap] = useState<Record<string, AiAssessmentAssistDto>>({});
  const [assistBusyId, setAssistBusyId] = useState<string | null>(null);

  const [discussionsOpen, setDiscussionsOpen] = useState(false);
  const [threads, setThreads] = useState<DiscussionThreadDto[]>([]);
  const [threadTitle, setThreadTitle] = useState("");
  const [threadBody, setThreadBody] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [discussionBusy, setDiscussionBusy] = useState(false);

  const flatLessons = useMemo(() => {
    if (!course) return [];
    return [...course.sections]
      .sort((a, b) => a.order - b.order)
      .flatMap((sec) =>
        [...sec.lessons]
          .sort((a, b) => a.order - b.order)
          .map((les) => ({ sectionTitle: sec.title, lesson: les })),
      );
  }, [course]);

  const loadPlayer = useCallback(async () => {
    if (!courseSlug) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const payload = await getCoursePlayer(courseSlug);
      setCourse(payload.course);
      setEnrollment(payload.enrollment);

      const map: Record<string, LessonProgressDto> = {};
      for (const item of payload.lessonProgress) {
        map[item.lessonId] = item;
      }
      setProgressMap(map);

      const requestedLesson = searchParamsRef.current.get("lesson");
      const firstLesson = payload.course.sections[0]?.lessons[0]?.lessonId ?? null;
      const resumeLesson = requestedLesson ?? payload.enrollment.lastLessonId ?? firstLesson;
      setActiveLessonId(resumeLesson);
      const activeSec =
        payload.course.sections.find((s) => s.lessons.some((l) => l.lessonId === resumeLesson)) ??
        payload.course.sections[0];
      if (activeSec) {
        setExpandedModules({ [activeSec.sectionId]: true });
      }
      if (
        resumeLesson &&
        payload.course.sections.some((s) => s.lessons.some((l) => l.lessonId === resumeLesson)) &&
        (!map[resumeLesson] || payload.enrollment.lastLessonId !== resumeLesson)
      ) {
        updateLessonProgress(payload.course.id, resumeLesson, {})
          .then((res) => {
            if (!res?.progress) return;
            setProgressMap((prev) => ({
              ...prev,
              [res.progress.lessonId]: res.progress,
            }));
            if (res.enrollment) {
              setEnrollment(res.enrollment);
            }
          })
          .catch(() => {});
      }
      listCourseDiscussions(payload.course.id)
        .then(setThreads)
        .catch(() => {});
    } catch (err) {
      setLoadError(
        err instanceof ApiClientError
          ? err.message
          : "Enroll in this course to access the learning player.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [courseSlug]);

  useEffect(() => {
    void loadPlayer();
  }, [loadPlayer]);

  useRealtimeSocket({
    onDiscussionNew: (payload) => {
      const thread = (payload as { thread?: DiscussionThreadDto })?.thread;
      if (thread && course && thread.courseId === course.id) {
        setThreads((prev) => (prev.some((t) => t.id === thread.id) ? prev : [thread, ...prev]));
      }
    },
    onDiscussionReply: (payload) => {
      const thread = (payload as { thread?: DiscussionThreadDto })?.thread;
      if (thread && course && thread.courseId === course.id) {
        setThreads((prev) => prev.map((t) => (t.id === thread.id ? thread : t)));
      }
    },
  });

  const activeIndex = flatLessons.findIndex((item) => item.lesson.lessonId === activeLessonId);
  const activeEntry = activeIndex >= 0 ? flatLessons[activeIndex]! : flatLessons[0];
  const activeLesson: CourseLessonDto | null = activeEntry?.lesson ?? null;

  useEffect(() => {
    if (!course || !activeLesson || activeLesson.type !== "quiz") {
      setAssessment(null);
      setAttemptResult(null);
      setSelectedAnswers({});
      setSelectedMultiAnswers({});
      setShortAnswers({});
      setQuizStartedAt(null);
      setQuizRemainingSeconds(null);
      return;
    }

    let active = true;
    setQuizLoading(true);
    setAttemptResult(null);
    setSelectedAnswers({});
    setSelectedMultiAnswers({});
    setShortAnswers({});
    setQuizStartedAt(new Date().toISOString());
    setQuizRemainingSeconds(null);
    getLearnerAssessment(course.id, activeLesson.lessonId)
      .then((data) => {
        if (!active) return;
        setAssessment(data);
        if (typeof data.timeLimitMinutes === "number" && data.timeLimitMinutes > 0) {
          setQuizRemainingSeconds(data.timeLimitMinutes * 60);
        }
      })
      .catch(() => {
        if (active) setAssessment(null);
      })
      .finally(() => {
        if (active) setQuizLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeLesson, course]);

  useEffect(() => {
    if (quizRemainingSeconds === null || quizRemainingSeconds <= 0 || attemptResult) {
      return;
    }
    const timer = window.setInterval(() => {
      setQuizRemainingSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [quizRemainingSeconds, attemptResult]);

  useEffect(() => {
    if (!course || !activeLesson || activeLesson.type !== "assignment") {
      setAssignmentView(null);
      setAssignmentText("");
      setAssignmentFile(null);
      return;
    }

    let active = true;
    setAssignmentLoading(true);
    setAssignmentFile(null);
    getLearnerAssignment(course.id, activeLesson.lessonId)
      .then((data) => {
        if (!active) return;
        setAssignmentView(data);
        setAssignmentText(data.mySubmission?.textResponse ?? "");
      })
      .catch(() => {
        if (active) {
          setAssignmentView(null);
          setAssignmentText("");
        }
      })
      .finally(() => {
        if (active) setAssignmentLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeLesson, course]);

  useEffect(() => {
    if (!course || !activeLesson || !activeLesson.mediaAssetKey) {
      setLessonMediaMime(null);
      setLessonMediaError(null);
      setLessonMediaUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }

    let active = true;
    let createdUrl: string | null = null;
    setLessonMediaLoading(true);
    setLessonMediaError(null);
    setLessonMediaMime(null);
    setLessonMediaUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });

    fetchLessonMediaBlob(course.id, activeLesson.lessonId)
      .then(({ blob, mimeType }) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setLessonMediaUrl(createdUrl);
        setLessonMediaMime(mimeType);
      })
      .catch((err) => {
        if (!active) return;
        setLessonMediaError(
          err instanceof ApiClientError ? err.message : "Could not stream lesson media.",
        );
      })
      .finally(() => {
        if (active) setLessonMediaLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activeLesson, course, mediaRetryNonce]);

  const handleDownloadCertificatePdf = async (certNumber: string) => {
    setActionError(null);
    setPdfDownloading(true);
    try {
      await downloadCertificatePdf(certNumber);
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Could not download certificate PDF.",
      );
    } finally {
      setPdfDownloading(false);
    }
  };

  const recordLessonOpened = useCallback((targetCourseId: string, lessonId: string) => {
    updateLessonProgress(targetCourseId, lessonId, {})
      .then((res) => {
        if (!res?.progress) return;
        setProgressMap((prev) => ({
          ...prev,
          [res.progress.lessonId]: res.progress,
        }));
        if (res.enrollment) {
          setEnrollment(res.enrollment);
        }
      })
      .catch(() => {});
  }, []);

  const selectLesson = (lessonId: string, opts?: { preserveNotice?: boolean }) => {
    setActiveLessonId(lessonId);
    if (!opts?.preserveNotice) {
      setNotice(null);
    }
    setActionError(null);
    setAiDrawerError(null);
    setAssistMap({});
    setSearchParams({ lesson: lessonId }, { replace: true });
    if (course && !opts?.preserveNotice) {
      recordLessonOpened(course.id, lessonId);
    }
  };

  const activeAiMessages = activeLesson ? (aiMessagesByLesson[activeLesson.lessonId] ?? []) : [];

  const handleAskCourseAi = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!course || !activeLesson) return;
    const lessonId = activeLesson.lessonId;
    const trimmed = aiPrompt.trim();
    if (!trimmed || aiBusy) return;
    setActionError(null);
    setAiDrawerError(null);
    setAiBusy(true);

    const priorMessages = aiMessagesByLesson[lessonId] ?? [];
    const userMsg: AiTutorMessageDto = {
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setAiMessagesByLesson((prev) => ({
      ...prev,
      [lessonId]: [...(prev[lessonId] ?? []), userMsg],
    }));
    setAiPrompt("");

    try {
      const res = await sendTutorMessage({
        message: trimmed,
        courseId: course.id,
        lessonId,
        history: priorMessages.slice(-4).map((m) => ({ role: m.role, content: m.content })),
      });
      setAiMessagesByLesson((prev) => ({
        ...prev,
        [lessonId]: [
          ...(prev[lessonId] ?? []),
          {
            role: "assistant",
            content: res.reply,
            citations: res.citations,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
    } catch (err) {
      setAiMessagesByLesson((prev) => ({
        ...prev,
        [lessonId]: priorMessages,
      }));
      setAiPrompt(trimmed);
      const errMsg =
        err instanceof ApiClientError ? err.message : "AI Tutor could not answer right now.";
      setAiDrawerError(errMsg);
    } finally {
      setAiBusy(false);
    }
  };

  const handleAssessmentAssist = async (questionId: string, mode: "hint" | "explain_mistake") => {
    if (!course || !activeLesson) return;
    setActionError(null);
    setAssistBusyId(questionId);
    try {
      const assist = await requestAssessmentAssist({
        courseId: course.id,
        lessonId: activeLesson.lessonId,
        questionId,
        mode,
        attemptId: attemptResult?.id ?? null,
      });
      setAssistMap((prev) => ({ ...prev, [questionId]: assist }));
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Unable to load AI quiz guidance.",
      );
    } finally {
      setAssistBusyId(null);
    }
  };

  const handleCreateDiscussion = async () => {
    if (!course || !threadTitle.trim() || !threadBody.trim() || discussionBusy) return;
    setActionError(null);
    setDiscussionBusy(true);
    try {
      const created = await createCourseDiscussion(course.id, {
        lessonId: activeLesson?.lessonId ?? null,
        title: threadTitle.trim(),
        body: threadBody.trim(),
      });
      setThreads((prev) => [created, ...prev]);
      setThreadTitle("");
      setThreadBody("");
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Could not post question.");
    } finally {
      setDiscussionBusy(false);
    }
  };

  const handleReplyDiscussion = async (threadId: string) => {
    const body = (replyDrafts[threadId] ?? "").trim();
    if (!course || !body || discussionBusy) return;
    setActionError(null);
    setDiscussionBusy(true);
    try {
      const updated = await replyToCourseDiscussion(course.id, threadId, {
        body,
        isInstructorAnswer: false,
      });
      setThreads((prev) => prev.map((t) => (t.id === threadId ? updated : t)));
      setReplyDrafts((prev) => ({ ...prev, [threadId]: "" }));
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Could not post reply.");
    } finally {
      setDiscussionBusy(false);
    }
  };

  const handleSilentCheckpoint = useCallback(
    async (positionSeconds: number, deltaSeconds: number, videoDurationSeconds?: number) => {
      if (!course || !activeLesson) return;
      setSyncStatus("saving");
      try {
        const res = await updateLessonProgress(course.id, activeLesson.lessonId, {
          lastPositionSeconds: positionSeconds,
          ...(deltaSeconds > 0 ? { watchedSecondsDelta: deltaSeconds } : {}),
          ...(videoDurationSeconds && videoDurationSeconds > 0 ? { videoDurationSeconds } : {}),
        });
        pendingCheckpointRef.current = null;
        if (res?.progress) {
          setProgressMap((prev) => ({
            ...prev,
            [res.progress.lessonId]: res.progress,
          }));
        }
        if (res?.enrollment) {
          setEnrollment(res.enrollment);
        }
        if (res?.certificateIssued) {
          setCelebrationCert(res.certificateIssued);
        }
        setSyncStatus("saved");
      } catch {
        // Queue checkpoint for automatic retry once connectivity returns
        pendingCheckpointRef.current = {
          courseId: course.id,
          lessonId: activeLesson.lessonId,
          positionSeconds,
          deltaSeconds,
          videoDurationSeconds,
        };
        setSyncStatus("queued");
      }
    },
    [course, activeLesson],
  );

  useEffect(() => {
    const flushQueued = () => {
      const pending = pendingCheckpointRef.current;
      if (!pending) return;
      void updateLessonProgress(pending.courseId, pending.lessonId, {
        lastPositionSeconds: pending.positionSeconds,
        ...(pending.deltaSeconds > 0 ? { watchedSecondsDelta: pending.deltaSeconds } : {}),
        ...(pending.videoDurationSeconds && pending.videoDurationSeconds > 0
          ? { videoDurationSeconds: pending.videoDurationSeconds }
          : {}),
      })
        .then((res) => {
          pendingCheckpointRef.current = null;
          if (res?.progress) {
            setProgressMap((prev) => ({
              ...prev,
              [res.progress.lessonId]: res.progress,
            }));
          }
          if (res?.enrollment) {
            setEnrollment(res.enrollment);
          }
          setSyncStatus("saved");
        })
        .catch(() => {});
    };

    const handlePageHide = () => {
      if (!course || !activeLesson || !videoRef.current) return;
      const el = videoRef.current;
      const currentSec = Math.round(el.currentTime ?? 0);
      const prevSec = progressMap[activeLesson.lessonId]?.lastPositionSeconds ?? 0;
      if (Math.abs(currentSec - prevSec) < 2) return;
      const durSec = Number.isFinite(el.duration) ? Math.round(el.duration) : 0;
      const delta = currentSec > prevSec ? currentSec - prevSec : 0;
      void updateLessonProgress(course.id, activeLesson.lessonId, {
        lastPositionSeconds: currentSec,
        ...(delta > 0 ? { watchedSecondsDelta: delta } : {}),
        ...(durSec > 0 ? { videoDurationSeconds: durSec } : {}),
      }).catch(() => {});
    };

    window.addEventListener("online", flushQueued);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("online", flushQueued);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [course, activeLesson, progressMap]);

  const handleSaveProgress = async (opts: { markCompleted?: boolean; deltaSeconds?: number }) => {
    if (!course || !activeLesson) return;
    setActionError(null);
    setNotice(null);
    setIsBusy(true);

    const prevPos = progressMap[activeLesson.lessonId]?.lastPositionSeconds ?? 0;
    const nextPos = prevPos + (opts.deltaSeconds ?? 0);
    const durSec =
      videoRef.current && Number.isFinite(videoRef.current.duration)
        ? Math.round(videoRef.current.duration)
        : 0;

    try {
      const res = await updateLessonProgress(course.id, activeLesson.lessonId, {
        ...(opts.deltaSeconds
          ? { lastPositionSeconds: nextPos, watchedSecondsDelta: opts.deltaSeconds }
          : {}),
        ...(durSec > 0 ? { videoDurationSeconds: durSec } : {}),
        ...(opts.markCompleted !== undefined ? { markCompleted: opts.markCompleted } : {}),
      });

      setProgressMap((prev) => ({
        ...prev,
        [res.progress.lessonId]: res.progress,
      }));
      setEnrollment(res.enrollment);

      if (res.certificateIssued) {
        setCelebrationCert(res.certificateIssued);
      } else if (opts.markCompleted) {
        const nextEntry = activeIndex >= 0 ? flatLessons[activeIndex + 1] : undefined;
        setNotice(
          nextEntry
            ? `Lesson completed! Advanced to "${nextEntry.lesson.title}".`
            : "Lesson marked complete.",
        );
        if (nextEntry) {
          selectLesson(nextEntry.lesson.lessonId, { preserveNotice: true });
        }
      } else {
        setNotice(`Playback checkpoint saved at ${res.progress.lastPositionSeconds}s.`);
      }
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Could not save progress.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!course || !activeLesson || !assessment) return;
    setActionError(null);
    setNotice(null);

    const answers = assessment.questions.map((q) => {
      const qType = q.type ?? "single_choice";
      if (qType === "multiple_select") {
        return {
          questionId: q.questionId,
          selectedOptionIndices: selectedMultiAnswers[q.questionId] ?? [],
        };
      }
      if (qType === "short_answer") {
        return {
          questionId: q.questionId,
          shortAnswerText: (shortAnswers[q.questionId] ?? "").trim(),
        };
      }
      return {
        questionId: q.questionId,
        selectedOptionIndex: selectedAnswers[q.questionId] ?? -1,
      };
    });

    const hasMissingAnswer = assessment.questions.some((q, idx) => {
      const qType = q.type ?? "single_choice";
      const ans = answers[idx]!;
      if (qType === "multiple_select") {
        return !ans.selectedOptionIndices || ans.selectedOptionIndices.length === 0;
      }
      if (qType === "short_answer") {
        return !ans.shortAnswerText;
      }
      return typeof ans.selectedOptionIndex !== "number" || ans.selectedOptionIndex < 0;
    });

    if (hasMissingAnswer) {
      setActionError("Answer every quiz question before submitting.");
      return;
    }

    setIsBusy(true);
    try {
      const durationSeconds = quizStartedAt
        ? Math.max(0, Math.round((Date.now() - new Date(quizStartedAt).getTime()) / 1000))
        : undefined;
      const result = await submitAssessmentAttempt(course.id, activeLesson.lessonId, {
        answers,
        ...(quizStartedAt ? { startedAt: quizStartedAt } : {}),
        ...(typeof durationSeconds === "number" ? { durationSeconds } : {}),
      });
      setAttemptResult(result);
      setEnrollment(result.enrollment);
      getLearnerAssessment(course.id, activeLesson.lessonId)
        .then(setAssessment)
        .catch(() => {});

      if (result.passed) {
        setProgressMap((prev) => ({
          ...prev,
          [activeLesson.lessonId]: {
            id: prev[activeLesson.lessonId]?.id ?? "quiz-done",
            userId: result.userId,
            courseId: course.id,
            enrollmentId: result.enrollment.id,
            lessonId: activeLesson.lessonId,
            isCompleted: true,
            lastPositionSeconds: 0,
            totalWatchedSeconds: 0,
            completedAt: result.submittedAt,
            updatedAt: result.submittedAt,
          },
        }));
      }

      if (result.certificateIssued) {
        setCelebrationCert(result.certificateIssued);
      }
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Could not submit assessment attempt.",
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course || !activeLesson || !assignmentView) return;
    setActionError(null);
    setNotice(null);

    const trimmedText = assignmentText.trim();
    if (!trimmedText && !assignmentFile && !assignmentView.mySubmission?.hasAttachment) {
      setActionError(
        "Provide a written response or attach a valid PDF/image file before submitting.",
      );
      return;
    }

    setIsBusy(true);
    try {
      const submission = await submitLearnerAssignment(course.id, activeLesson.lessonId, {
        textResponse: trimmedText,
        file: assignmentFile,
      });
      setAssignmentView((prev) => (prev ? { ...prev, mySubmission: submission } : prev));
      setAssignmentFile(null);
      setNotice("Assignment submitted for instructor review.");
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Could not submit assignment.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownloadOwnAssignmentFile = async () => {
    if (!course || !activeLesson || !assignmentView?.mySubmission?.attachmentFilename) return;
    setActionError(null);
    setAssignmentDownloading(true);
    try {
      await downloadLearnerAssignmentAttachment(
        course.id,
        activeLesson.lessonId,
        assignmentView.mySubmission.attachmentFilename,
      );
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : "Could not download attachment.",
      );
    } finally {
      setAssignmentDownloading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-surface-bg py-14">
        <Container>
          <p className="text-sm text-text-secondary">Loading course player...</p>
        </Container>
      </div>
    );
  }

  if (loadError || !course || !enrollment) {
    return (
      <div className="bg-surface-bg py-14">
        <Container className="max-w-2xl space-y-4">
          <ErrorState
            description={loadError ?? "Enrollment required."}
            onRetry={() => {
              void loadPlayer();
            }}
          />
          <div className="text-center">
            <LinkButton to={courseSlug ? `/courses/${courseSlug}` : "/courses"} variant="outline">
              Back to Course Overview
            </LinkButton>
          </div>
        </Container>
      </div>
    );
  }

  const activeProgress = activeLesson ? progressMap[activeLesson.lessonId] : undefined;

  return (
    <div className="bg-surface-bg py-6 sm:py-10">
      <PageMeta title={`Learn · ${course.title}`} description={course.subtitle} />
      <Container>
        {/* Top Progress Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={sidebarOpen ? "Collapse syllabus" : "Expand syllabus"}
              onClick={() => setSidebarOpen((open) => !open)}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </Button>
            <div>
              <h1 className="text-lg font-bold text-text-main">{course.title}</h1>
              <p className="text-xs text-text-secondary">
                {enrollment.completedLessonsCount} of {enrollment.totalLessonsSnapshot} lessons
                completed • {enrollment.progressPercent}%
                {syncStatus === "saving"
                  ? " • Saving progress..."
                  : syncStatus === "queued"
                    ? " • Offline sync queued"
                    : syncStatus === "saved"
                      ? " • Progress synced"
                      : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Button
              type="button"
              variant={aiDrawerOpen ? "primary" : "outline"}
              size="sm"
              onClick={() => {
                const next = !aiDrawerOpen;
                setAiDrawerOpen(next);
                if (next) {
                  setTimeout(
                    () =>
                      aiPanelRef.current?.scrollIntoView?.({
                        behavior: "smooth",
                        block: "nearest",
                      }),
                    50,
                  );
                }
              }}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Ask SkillSphere
            </Button>
            <Button
              type="button"
              variant={discussionsOpen ? "primary" : "outline"}
              size="sm"
              onClick={() => {
                const next = !discussionsOpen;
                setDiscussionsOpen(next);
                if (next) {
                  setTimeout(
                    () =>
                      qaPanelRef.current?.scrollIntoView?.({
                        behavior: "smooth",
                        block: "nearest",
                      }),
                    50,
                  );
                }
              }}
            >
              <MessageSquare className="h-4 w-4" aria-hidden="true" />
              Q&amp;A Discussions ({threads.length})
            </Button>
            {enrollment.certificateNumber ? (
              <LinkButton
                to={`/certificates/${enrollment.certificateNumber}`}
                variant="primary"
                size="sm"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                View Certificate
              </LinkButton>
            ) : null}
            <LinkButton to="/my-learning" variant="outline" size="sm">
              My Learning
            </LinkButton>
            <LinkButton to="/dashboard" variant="ghost" size="sm">
              Dashboard
            </LinkButton>
          </div>
        </div>

        {/* Two-Column Player Layout: LEFT = Stage & Notes, RIGHT = Curriculum Sidebar */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Collapsible Curriculum Sidebar (RIGHT column on desktop) */}
          {sidebarOpen ? (
            <aside aria-label="Course syllabus" className="order-2 space-y-3 lg:col-span-4">
              <Card>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-text-main">Course Progress</h2>
                    <Badge tone={enrollment.certificateEligible ? "teal" : "blue"}>
                      {enrollment.progressPercent}%
                    </Badge>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full bg-brand-primary transition-all"
                      style={{ width: `${enrollment.progressPercent}%` }}
                    />
                  </div>
                  {(() => {
                    const totalReq =
                      enrollment.requiredLessonsCount ?? enrollment.totalLessonsSnapshot;
                    const completedReq =
                      enrollment.completedRequiredLessonsCount ?? enrollment.completedLessonsCount;
                    const remainingReq =
                      enrollment.remainingRequiredLessonsCount ??
                      Math.max(0, totalReq - completedReq);
                    const totalMod = enrollment.totalModulesCount ?? course.sections.length;
                    const completedMod = enrollment.completedModulesCount ?? 0;
                    const totalQuizzes = enrollment.mandatoryQuizzesCount ?? 0;
                    const passedQuizzes = enrollment.passedMandatoryQuizzesCount ?? 0;
                    const eligible = Boolean(
                      enrollment.certificateEligible ?? enrollment.certificateNumber,
                    );
                    return (
                      <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs">
                        <div className="flex justify-between text-text-secondary">
                          <span>Completed Lessons</span>
                          <strong className="text-text-main">
                            {completedReq} / {totalReq}
                          </strong>
                        </div>
                        <div className="flex justify-between text-text-secondary">
                          <span>Remaining Lessons</span>
                          <strong className="text-text-main">{remainingReq}</strong>
                        </div>
                        <div className="flex justify-between text-text-secondary">
                          <span>Completed Modules</span>
                          <strong className="text-text-main">
                            {completedMod} / {totalMod}
                          </strong>
                        </div>
                        {totalQuizzes > 0 ? (
                          <div className="flex justify-between text-text-secondary">
                            <span>Required Quizzes</span>
                            <strong className="text-text-main">
                              {passedQuizzes} / {totalQuizzes} passed
                            </strong>
                          </div>
                        ) : null}
                        <div className="border-t border-border-subtle pt-2">
                          <div className="flex items-center justify-between">
                            <span className="text-text-secondary">Certificate Status</span>
                            <Badge tone={eligible ? "teal" : "amber"}>
                              {eligible ? "Unlocked" : "Not Yet Eligible"}
                            </Badge>
                          </div>
                          {!eligible ? (
                            <p className="mt-1 text-[11px] text-text-secondary">
                              Complete the remaining required lessons and assessments to unlock your
                              certificate.
                            </p>
                          ) : enrollment.certificateNumber ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="mt-2 w-full"
                              disabled={pdfDownloading}
                              onClick={() =>
                                void handleDownloadCertificatePdf(enrollment.certificateNumber!)
                              }
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              {pdfDownloading ? "Downloading..." : "Download PDF Certificate"}
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="space-y-2.5">
                    {course.sections.map((section) => {
                      const modSummary = enrollment.moduleProgress?.find(
                        (m) => m.sectionId === section.sectionId,
                      );
                      const modDoneCount =
                        modSummary?.completedLessons ??
                        section.lessons.filter((les) => progressMap[les.lessonId]?.isCompleted)
                          .length;
                      const modTotal = modSummary?.totalLessons ?? section.lessons.length;
                      const modPercent =
                        modSummary?.progressPercent ??
                        (modTotal > 0 ? Math.round((modDoneCount / modTotal) * 100) : 0);
                      const isModuleComplete =
                        modSummary?.isCompleted ?? (modTotal > 0 && modDoneCount === modTotal);
                      const containsActive = section.lessons.some(
                        (l) => l.lessonId === activeLesson?.lessonId,
                      );
                      const isExpanded =
                        expandedModules[section.sectionId] ?? (containsActive || modTotal <= 5);

                      return (
                        <div
                          key={section.sectionId}
                          className="overflow-hidden rounded-xl border border-border-subtle bg-surface-bg"
                        >
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpandedModules((prev) => ({
                                ...prev,
                                [section.sectionId]: !isExpanded,
                              }))
                            }
                            className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-surface-muted"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="flex items-center gap-1.5 truncate text-xs font-bold text-text-main">
                                {isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-secondary" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-secondary" />
                                )}
                                <span className="truncate">{section.title}</span>
                              </p>
                              <p className="mt-0.5 pl-5 text-[11px] text-text-secondary">
                                {modDoneCount}/{modTotal} completed • {modPercent}%
                              </p>
                            </div>
                            {isModuleComplete ? (
                              <Badge tone="teal" className="shrink-0">
                                Done
                              </Badge>
                            ) : null}
                          </button>

                          {isExpanded ? (
                            <ul className="space-y-1 border-t border-border-subtle bg-surface-card p-1.5">
                              {section.lessons.map((lesson) => {
                                const lesProgress = progressMap[lesson.lessonId];
                                const done = Boolean(lesProgress?.isCompleted);
                                const isActive = activeLesson?.lessonId === lesson.lessonId;
                                const watchPct = lesProgress?.watchPercent ?? 0;
                                return (
                                  <li key={lesson.lessonId}>
                                    <button
                                      type="button"
                                      onClick={() => selectLesson(lesson.lessonId)}
                                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                                        isActive
                                          ? "bg-brand-primary/10 font-semibold text-brand-primary ring-1 ring-brand-primary/25"
                                          : "text-text-main hover:bg-surface-bg"
                                      }`}
                                    >
                                      <span className="flex min-w-0 items-center gap-2">
                                        {done ? (
                                          <CheckCircle2
                                            className="h-3.5 w-3.5 shrink-0 text-teal-600"
                                            aria-label="Completed"
                                          />
                                        ) : lesson.type === "quiz" ? (
                                          <HelpCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                                        ) : lesson.type === "video" ? (
                                          <Video className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
                                        ) : lesson.type === "resource" ? (
                                          <FolderDown className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                                        ) : lesson.type === "assignment" ? (
                                          <ClipboardList className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                                        ) : lesson.type === "live" ? (
                                          <Radio className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                                        ) : (
                                          <FileText className="h-3.5 w-3.5 shrink-0 text-text-secondary" />
                                        )}
                                        <span className="truncate">{lesson.title}</span>
                                      </span>
                                      <span className="shrink-0 text-[11px] text-text-secondary">
                                        {!done && watchPct > 0
                                          ? `${watchPct}% • `
                                          : !done && lesProgress?.startedAt
                                            ? "Started • "
                                            : ""}
                                        {lesson.durationMinutes}m
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </aside>
          ) : null}

          {/* Lesson Player Main Stage (LEFT column on desktop) */}
          <div className={sidebarOpen ? "order-1 lg:col-span-8" : "lg:col-span-12"}>
            {activeLesson ? (
              <Card>
                <CardContent className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
                    <div>
                      <p className="text-xs font-semibold text-brand-primary">
                        {activeEntry?.sectionTitle}
                      </p>
                      <h2 className="mt-1 text-xl font-bold text-text-main">
                        {activeLesson.title}
                      </h2>
                      <p className="mt-1 flex items-center gap-2 text-xs text-text-secondary">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {activeLesson.type} • {activeLesson.durationMinutes} min
                      </p>
                    </div>
                    {activeProgress?.isCompleted ? (
                      <Badge tone="teal">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completed
                      </Badge>
                    ) : null}
                  </div>

                  {notice ? (
                    <div
                      role="status"
                      className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900"
                    >
                      {notice}
                    </div>
                  ) : null}
                  {actionError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                    >
                      {actionError}
                    </div>
                  ) : null}

                  {activeLesson.type === "quiz" ? (
                    <div className="space-y-5">
                      {quizLoading ? (
                        <p className="text-sm text-text-secondary">Loading assessment...</p>
                      ) : !assessment ? (
                        <div className="rounded-xl border border-border-subtle bg-surface-bg p-5 text-sm text-text-secondary">
                          The instructor has not attached questions to this quiz lesson yet.
                        </div>
                      ) : (
                        <>
                          <div className="rounded-xl border border-border-subtle bg-surface-bg p-4 text-xs text-text-secondary">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-text-main">
                                  {assessment.title}
                                </p>
                                {assessment.description ? (
                                  <p className="mt-1">{assessment.description}</p>
                                ) : null}
                              </div>
                              {typeof assessment.timeLimitMinutes === "number" &&
                              assessment.timeLimitMinutes > 0 ? (
                                <Badge
                                  tone={
                                    quizRemainingSeconds === 0
                                      ? "amber"
                                      : quizRemainingSeconds !== null && quizRemainingSeconds <= 60
                                        ? "amber"
                                        : "blue"
                                  }
                                >
                                  <Clock className="h-3 w-3" aria-hidden="true" />
                                  {quizRemainingSeconds === null
                                    ? `${assessment.timeLimitMinutes}m limit`
                                    : quizRemainingSeconds === 0
                                      ? "Time limit reached"
                                      : `${Math.floor(quizRemainingSeconds / 60)}:${String(quizRemainingSeconds % 60).padStart(2, "0")} left`}
                                </Badge>
                              ) : null}
                            </div>
                            <p className="mt-2">
                              Passing score: <strong>{assessment.passingScorePercent}%</strong> •
                              Attempts used: <strong>{assessment.attemptsUsed}</strong>
                              {assessment.maxAttempts ? ` / ${assessment.maxAttempts}` : ""}
                              {typeof assessment.bestScorePercent === "number"
                                ? ` • Best score: ${assessment.bestScorePercent}%`
                                : ""}
                            </p>
                          </div>

                          {attemptResult ? (
                            <div
                              role="status"
                              className={`rounded-xl border p-4 text-sm ${
                                attemptResult.passed
                                  ? "border-teal-200 bg-teal-50 text-teal-900"
                                  : "border-amber-200 bg-amber-50 text-amber-950"
                              }`}
                            >
                              <p className="font-bold">
                                Score: {attemptResult.scorePercent}% —{" "}
                                {attemptResult.passed ? "Passed!" : "Not Passed Yet"}
                                {attemptResult.timedOut ? " (Time Limit Exceeded)" : ""}
                              </p>
                            </div>
                          ) : null}

                          <div className="space-y-4">
                            {assessment.questions.map((question, qIndex) => {
                              const qType = question.type ?? "single_choice";
                              const feedback = attemptResult?.feedback.find(
                                (f) => f.questionId === question.questionId,
                              );
                              const multiSelected = selectedMultiAnswers[question.questionId] ?? [];
                              return (
                                <fieldset
                                  key={question.questionId}
                                  className="space-y-2 rounded-xl border border-border-subtle p-4"
                                >
                                  <legend className="px-1 text-sm font-semibold text-text-main">
                                    {qIndex + 1}. {question.prompt}
                                    {qType === "multiple_select" ? (
                                      <span className="ml-2 text-xs font-normal text-text-secondary">
                                        (Select all that apply)
                                      </span>
                                    ) : null}
                                  </legend>

                                  {qType === "short_answer" ? (
                                    <div className="pt-1">
                                      <Input
                                        label="Your Answer"
                                        placeholder="Type your concise answer..."
                                        value={shortAnswers[question.questionId] ?? ""}
                                        onChange={(e) =>
                                          setShortAnswers((prev) => ({
                                            ...prev,
                                            [question.questionId]: e.target.value,
                                          }))
                                        }
                                      />
                                    </div>
                                  ) : qType === "multiple_select" ? (
                                    <div className="space-y-1.5 pt-1">
                                      {question.options.map((opt, optIdx) => {
                                        const isChecked = multiSelected.includes(optIdx);
                                        return (
                                          <label
                                            key={`${question.questionId}-${optIdx}`}
                                            className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-surface-bg"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={isChecked}
                                              onChange={() =>
                                                setSelectedMultiAnswers((prev) => {
                                                  const current = prev[question.questionId] ?? [];
                                                  const next = current.includes(optIdx)
                                                    ? current.filter((i) => i !== optIdx)
                                                    : [...current, optIdx];
                                                  return { ...prev, [question.questionId]: next };
                                                })
                                              }
                                            />
                                            <span>{opt}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <div className="space-y-1.5 pt-1">
                                      {question.options.map((opt, optIdx) => (
                                        <label
                                          key={`${question.questionId}-${optIdx}`}
                                          className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm hover:bg-surface-bg"
                                        >
                                          <input
                                            type="radio"
                                            name={question.questionId}
                                            checked={
                                              selectedAnswers[question.questionId] === optIdx
                                            }
                                            onChange={() =>
                                              setSelectedAnswers((prev) => ({
                                                ...prev,
                                                [question.questionId]: optIdx,
                                              }))
                                            }
                                          />
                                          <span>{opt}</span>
                                        </label>
                                      ))}
                                    </div>
                                  )}

                                  {feedback ? (
                                    <p
                                      className={`mt-2 text-xs font-medium ${
                                        feedback.isCorrect ? "text-teal-700" : "text-red-600"
                                      }`}
                                    >
                                      {feedback.isCorrect
                                        ? "Correct!"
                                        : qType === "short_answer"
                                          ? `Incorrect${feedback.acceptedAnswers?.length ? ` (Expected: ${feedback.acceptedAnswers[0]})` : ""}`
                                          : qType === "multiple_select"
                                            ? `Incorrect (Correct options: ${(feedback.correctOptionIndices ?? []).map((i) => `#${i + 1}`).join(", ")})`
                                            : `Incorrect (Correct option #${feedback.correctOptionIndex + 1})`}
                                      {feedback.explanation ? ` — ${feedback.explanation}` : ""}
                                    </p>
                                  ) : null}

                                  <div className="mt-2 flex flex-wrap gap-2">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      disabled={assistBusyId === question.questionId}
                                      onClick={() =>
                                        void handleAssessmentAssist(question.questionId, "hint")
                                      }
                                    >
                                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                                      Get Hint
                                    </Button>
                                    {feedback && !feedback.isCorrect ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={assistBusyId === question.questionId}
                                        onClick={() =>
                                          void handleAssessmentAssist(
                                            question.questionId,
                                            "explain_mistake",
                                          )
                                        }
                                      >
                                        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                                        Explain My Mistake
                                      </Button>
                                    ) : null}
                                  </div>

                                  {assistMap[question.questionId] ? (
                                    <div className="mt-2 space-y-1.5 rounded-lg border border-brand-primary/20 bg-brand-primary/5 p-3 text-xs text-text-main">
                                      <p className="font-semibold text-brand-primary">
                                        {assistMap[question.questionId]!.mode === "hint"
                                          ? "AI Study Hint"
                                          : "AI Mistake Breakdown"}
                                      </p>
                                      <p>{assistMap[question.questionId]!.guidance}</p>
                                      {assistMap[question.questionId]!.keyConcepts.length > 0 ? (
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                          {assistMap[question.questionId]!.keyConcepts.map(
                                            (concept, kIdx) => (
                                              <Badge key={`${concept}-${kIdx}`} tone="neutral">
                                                {concept}
                                              </Badge>
                                            ),
                                          )}
                                        </div>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </fieldset>
                              );
                            })}
                          </div>

                          <div className="flex justify-end">
                            <Button
                              type="button"
                              variant="primary"
                              disabled={isBusy}
                              onClick={() => void handleSubmitQuiz()}
                            >
                              {isBusy ? "Grading..." : "Submit Quiz Answers"}
                            </Button>
                          </div>

                          {assessment.attemptHistory && assessment.attemptHistory.length > 0 ? (
                            <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
                              <p className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                                Attempt History ({assessment.attemptHistory.length})
                              </p>
                              <div className="divide-y divide-border-subtle text-xs">
                                {assessment.attemptHistory.map((item) => (
                                  <div
                                    key={item.attemptNumber}
                                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                                  >
                                    <span className="font-semibold text-text-main">
                                      Attempt #{item.attemptNumber}
                                    </span>
                                    <div className="flex items-center gap-2">
                                      {typeof item.durationSeconds === "number" ? (
                                        <span className="text-text-secondary">
                                          {item.durationSeconds}s
                                        </span>
                                      ) : null}
                                      <Badge tone={item.passed ? "teal" : "amber"}>
                                        {item.scorePercent}% •{" "}
                                        {item.passed ? "Passed" : "Did Not Pass"}
                                      </Badge>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {activeLesson.type === "video" ? (
                        <CourseVideoPlayer
                          title={activeLesson.title}
                          mediaUrl={lessonMediaUrl}
                          mediaMime={lessonMediaMime}
                          mediaAssetKey={activeLesson.mediaAssetKey}
                          isLoading={lessonMediaLoading}
                          error={lessonMediaError}
                          captionsVtt={activeLesson.captionsVtt}
                          initialPositionSeconds={activeProgress?.lastPositionSeconds ?? 0}
                          videoRef={videoRef}
                          onRetryMedia={() => setMediaRetryNonce((n) => n + 1)}
                          onCheckpoint={(posSec, deltaSec, durSec) => {
                            void handleSilentCheckpoint(posSec, deltaSec, durSec);
                          }}
                          onEnded={() => {
                            if (!activeProgress?.isCompleted) {
                              void handleSaveProgress({ markCompleted: true });
                            }
                          }}
                        />
                      ) : activeLesson.type === "live" ? (
                        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/70 p-5 dark:border-rose-900/50 dark:bg-rose-950/30 sm:flex-row sm:items-center">
                          <div className="flex items-start gap-3">
                            <Radio
                              className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400"
                              aria-hidden="true"
                            />
                            <div>
                              <p className="text-sm font-bold text-text-main">Live Class Session</p>
                              <p className="mt-1 text-xs text-text-secondary">
                                Join interactive live sessions scheduled for this course inside the
                                Live Classes Lobby.
                              </p>
                            </div>
                          </div>
                          <LinkButton to="/live-classes" variant="primary" size="sm">
                            Open Live Lobby
                          </LinkButton>
                        </div>
                      ) : activeLesson.type === "assignment" ? (
                        assignmentLoading ? (
                          <p className="text-sm text-text-secondary">Loading assignment brief...</p>
                        ) : !assignmentView ? (
                          <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 dark:border-indigo-900/50 dark:bg-indigo-950/30">
                            <ClipboardList
                              className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400"
                              aria-hidden="true"
                            />
                            <div>
                              <p className="text-sm font-bold text-text-main">
                                Course Assignment Instructions
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                                Review the lesson overview below. Your instructor has not published
                                formal submission fields for this lesson yet.
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-4 rounded-2xl border border-indigo-200/80 bg-surface-bg p-5 dark:border-indigo-900/60">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <ClipboardList
                                  className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary"
                                  aria-hidden="true"
                                />
                                <div>
                                  <p className="text-sm font-bold text-text-main">
                                    {assignmentView.assignment.title}
                                  </p>
                                  <p className="mt-0.5 text-xs text-text-secondary">
                                    Max points:{" "}
                                    <strong>{assignmentView.assignment.maxPoints}</strong>
                                    {assignmentView.assignment.dueAt
                                      ? ` • Due ${new Date(assignmentView.assignment.dueAt).toLocaleString()}`
                                      : " • Flexible deadline"}
                                  </p>
                                </div>
                              </div>
                              <Badge
                                tone={
                                  assignmentView.mySubmission?.status === "graded"
                                    ? "teal"
                                    : assignmentView.mySubmission?.status === "needs_revision"
                                      ? "amber"
                                      : assignmentView.mySubmission?.status === "submitted"
                                        ? "blue"
                                        : "neutral"
                                }
                              >
                                {assignmentView.mySubmission?.status === "graded"
                                  ? `Graded: ${assignmentView.mySubmission.score ?? 0}/${assignmentView.assignment.maxPoints}`
                                  : assignmentView.mySubmission?.status === "needs_revision"
                                    ? "Revision Requested"
                                    : assignmentView.mySubmission?.status === "submitted"
                                      ? "Submitted for Review"
                                      : "Not Submitted"}
                              </Badge>
                            </div>

                            <div className="rounded-xl border border-border-subtle bg-surface-card p-3.5 text-sm leading-relaxed text-text-main whitespace-pre-line">
                              {assignmentView.assignment.instructions}
                            </div>

                            {assignmentView.mySubmission?.feedback ? (
                              <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3.5 text-xs text-teal-950 dark:border-teal-900/60 dark:bg-teal-950/30 dark:text-teal-100">
                                <p className="font-bold">Instructor Feedback</p>
                                <p className="mt-1 whitespace-pre-line">
                                  {assignmentView.mySubmission.feedback}
                                </p>
                              </div>
                            ) : null}

                            {assignmentView.mySubmission?.hasAttachment ? (
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-card px-3.5 py-2.5 text-xs">
                                <span className="font-medium text-text-main">
                                  Attached file:{" "}
                                  <strong>{assignmentView.mySubmission.attachmentFilename}</strong>
                                </span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={assignmentDownloading}
                                  onClick={() => void handleDownloadOwnAssignmentFile()}
                                >
                                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                  {assignmentDownloading ? "Downloading..." : "Download Attachment"}
                                </Button>
                              </div>
                            ) : null}

                            {assignmentView.mySubmission?.status !== "graded" ? (
                              <form
                                onSubmit={(e) => void handleSubmitAssignment(e)}
                                className="space-y-3"
                              >
                                {assignmentView.assignment.allowTextSubmission ? (
                                  <Textarea
                                    label="Written Submission"
                                    rows={4}
                                    placeholder="Paste your write-up, architecture summary, or project links..."
                                    value={assignmentText}
                                    onChange={(e) => setAssignmentText(e.target.value)}
                                  />
                                ) : null}

                                {assignmentView.assignment.allowFileUpload ? (
                                  <div>
                                    <label className="mb-1.5 block text-xs font-semibold text-text-main">
                                      Attach Supporting File (PDF, PNG, JPEG, WEBP • max 10 MB)
                                    </label>
                                    <input
                                      type="file"
                                      accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                                      onChange={(e) =>
                                        setAssignmentFile(e.target.files?.[0] ?? null)
                                      }
                                      className="block w-full text-xs text-text-secondary file:mr-3 file:rounded-lg file:border file:border-border-subtle file:bg-surface-card file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-text-main"
                                    />
                                  </div>
                                ) : null}

                                <div className="flex justify-end">
                                  <Button type="submit" variant="primary" disabled={isBusy}>
                                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                                    {isBusy
                                      ? "Submitting..."
                                      : assignmentView.mySubmission
                                        ? "Update Submission"
                                        : "Submit Assignment"}
                                  </Button>
                                </div>
                              </form>
                            ) : null}
                          </div>
                        )
                      ) : activeLesson.mediaAssetKey ? (
                        lessonMediaLoading ? (
                          <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-border-subtle bg-slate-900 p-6 text-center text-white">
                            <p className="text-sm font-semibold">{activeLesson.title}</p>
                            <p className="mt-1 text-xs text-slate-300">
                              Loading lesson material...
                            </p>
                          </div>
                        ) : lessonMediaError ? (
                          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                            {lessonMediaError}
                          </div>
                        ) : lessonMediaUrl && lessonMediaMime?.startsWith("image/") ? (
                          <img
                            src={lessonMediaUrl}
                            alt={activeLesson.title}
                            className="max-h-[480px] w-full rounded-2xl border border-border-subtle bg-surface-bg object-contain"
                          />
                        ) : lessonMediaUrl ? (
                          <div className="space-y-2">
                            <iframe
                              src={lessonMediaUrl}
                              title={activeLesson.title}
                              className="h-[460px] w-full rounded-2xl border border-border-subtle bg-white"
                            />
                          </div>
                        ) : null
                      ) : (
                        <div className="rounded-2xl border border-border-subtle bg-surface-bg p-5">
                          <p className="text-xs font-bold uppercase tracking-wide text-text-secondary">
                            Reading &amp; Study Module
                          </p>
                          <p className="mt-1 text-sm text-text-main">
                            Review the study guide below and mark complete when finished.
                          </p>
                        </div>
                      )}

                      {/* Lesson Description */}
                      <div className="space-y-2">
                        <h3 className="text-sm font-bold text-text-main">Lesson Overview</h3>
                        <p className="whitespace-pre-line text-sm leading-relaxed text-text-secondary">
                          {activeLesson.description ||
                            "Study this module carefully and use the Ask SkillSphere AI Tutor if you want examples or practice exercises."}
                        </p>
                      </div>

                      {/* Learning Resources & Notes Panels */}
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
                          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-text-main">
                            <FolderDown className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                            Learning Resources
                          </p>
                          {activeLesson.mediaAssetKey &&
                          lessonMediaUrl &&
                          !lessonMediaMime?.startsWith("video/") ? (
                            <a
                              href={lessonMediaUrl}
                              download={`${activeLesson.title}.${lessonMediaMime?.split("/")[1]?.replace("jpeg", "jpg") || "pdf"}`}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-primary hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              Download Lesson Material
                            </a>
                          ) : activeLesson.mediaAssetKey && activeLesson.type === "video" ? (
                            <p className="text-xs text-text-secondary">
                              Streaming video lesson attached.
                              {activeLesson.captionsVtt ? " Subtitles (CC) available." : ""}
                            </p>
                          ) : (
                            <p className="text-xs text-text-secondary">
                              No downloadable files attached to this lesson.
                            </p>
                          )}
                        </div>

                        <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-bg p-4">
                          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-text-main">
                            <NotebookPen
                              className="h-3.5 w-3.5 text-brand-primary"
                              aria-hidden="true"
                            />
                            Study Notes &amp; Checkpoints
                          </p>
                          <p className="text-xs text-text-secondary">
                            {activeProgress?.lastPositionSeconds
                              ? `Last saved timestamp: ${activeProgress.lastPositionSeconds}s.`
                              : "Use Save Timestamp or Ask SkillSphere to capture concepts cleanly."}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
                        {activeLesson.type === "video" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => {
                              const currentSec = Math.round(videoRef.current?.currentTime ?? 0);
                              const prevSec = activeProgress?.lastPositionSeconds ?? 0;
                              const delta = currentSec > prevSec ? currentSec - prevSec : 30;
                              void handleSaveProgress({ deltaSeconds: delta });
                            }}
                          >
                            Save Timestamp
                          </Button>
                        ) : (
                          <span />
                        )}

                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleSaveProgress({ markCompleted: true })}
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          {activeProgress?.isCompleted
                            ? "Completed (Next Lesson)"
                            : "Mark Complete & Continue"}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Lesson Prev/Next Footer */}
                  <div className="flex items-center justify-between border-t border-border-subtle pt-4">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={activeIndex <= 0}
                      onClick={() => {
                        const prev = flatLessons[activeIndex - 1];
                        if (prev) selectLesson(prev.lesson.lessonId);
                      }}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous Lesson
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={activeIndex < 0 || activeIndex >= flatLessons.length - 1}
                      onClick={() => {
                        const next = flatLessons[activeIndex + 1];
                        if (next) selectLesson(next.lesson.lessonId);
                      }}
                    >
                      Next Lesson
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>

        {aiDrawerOpen && activeLesson ? (
          <div ref={aiPanelRef}>
            <Card className="border-brand-primary/30 bg-surface-card">
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                    <h2 className="text-sm font-bold text-text-main">
                      Lesson AI Tutor — {activeLesson.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Close AI Tutor drawer"
                    onClick={() => setAiDrawerOpen(false)}
                    className="rounded-lg p-1 text-text-secondary hover:bg-surface-bg hover:text-text-main"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {aiDrawerError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  >
                    {aiDrawerError}
                  </div>
                ) : null}

                <div className="max-h-60 space-y-2.5 overflow-y-auto rounded-xl border border-border-subtle bg-surface-bg p-3">
                  {activeAiMessages.length === 0 ? (
                    <p className="text-xs text-text-secondary">
                      Ask a question about &ldquo;{activeLesson.title}&rdquo;. Responses stay
                      grounded in your enrolled curriculum.
                    </p>
                  ) : (
                    activeAiMessages.map((msg, idx) => (
                      <div
                        key={`${msg.createdAt}-${idx}`}
                        className={`rounded-lg p-2.5 text-xs ${
                          msg.role === "user"
                            ? "ml-auto max-w-xl bg-brand-primary text-white"
                            : "mr-auto max-w-xl border border-border-subtle bg-surface-card text-text-main"
                        }`}
                      >
                        <p className="whitespace-pre-line">{msg.content}</p>
                        {msg.citations && msg.citations.length > 0 ? (
                          <div className="mt-1.5 space-y-1 border-t border-border-subtle pt-1 text-[11px] text-text-secondary">
                            {msg.citations.map((cit, cIdx) => (
                              <p key={`${cit.sourceTitle}-${cIdx}`}>
                                <strong>Source:</strong> {cit.sourceTitle}
                                {cit.snippet ? ` — ${cit.snippet}` : ""}
                              </p>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={(e) => void handleAskCourseAi(e)} className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label="Ask lesson AI tutor"
                      placeholder={`Ask about ${activeLesson.title}...`}
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                    />
                  </div>
                  <Button type="submit" variant="primary" size="sm" disabled={aiBusy}>
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    {aiBusy ? "Asking..." : "Ask"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {discussionsOpen ? (
          <div ref={qaPanelRef}>
            <Card className="border-border-subtle bg-surface-card">
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                  <h2 className="text-sm font-bold text-text-main">
                    Course Q&amp;A &amp; Instructor Announcements
                  </h2>
                  <button
                    type="button"
                    onClick={() => setDiscussionsOpen(false)}
                    className="text-xs font-semibold text-text-secondary hover:text-text-main"
                  >
                    Close
                  </button>
                </div>

                <div className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4">
                  <Input
                    label="Question or Topic Title"
                    placeholder="Ask peers or the instructor about this lesson..."
                    value={threadTitle}
                    onChange={(e) => setThreadTitle(e.target.value)}
                  />
                  <Textarea
                    label="Details"
                    rows={2}
                    placeholder="Include what you tried or where you got stuck..."
                    value={threadBody}
                    onChange={(e) => setThreadBody(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={discussionBusy}
                    onClick={() => void handleCreateDiscussion()}
                  >
                    Post Discussion Question
                  </Button>
                </div>

                {threads.length === 0 ? (
                  <p className="text-xs text-text-secondary">
                    No discussions yet. Start the conversation for this course!
                  </p>
                ) : (
                  <div className="space-y-3">
                    {threads.map((thread) => (
                      <div
                        key={thread.id}
                        className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {thread.isPinned ? <Badge tone="violet">Pinned</Badge> : null}
                            <Badge
                              tone={thread.authorRoleBadge === "instructor" ? "teal" : "neutral"}
                            >
                              {thread.authorRoleBadge}
                            </Badge>
                            <strong className="text-sm text-text-main">{thread.title}</strong>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void submitCommunityReport({
                                targetType: "discussion",
                                targetId: thread.id,
                                reason: "Inappropriate discussion post",
                                details: "Reported from course player",
                              })
                                .then(() => setNotice("Discussion reported for moderation review."))
                                .catch((err) =>
                                  setActionError(
                                    err instanceof ApiClientError
                                      ? err.message
                                      : "Could not report discussion.",
                                  ),
                                );
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-text-secondary hover:text-text-main"
                          >
                            <Flag className="h-3 w-3" aria-hidden="true" />
                            Report
                          </button>
                        </div>
                        <p className="text-text-main">{thread.body}</p>

                        {thread.replies.length > 0 ? (
                          <ul className="space-y-2 border-l-2 border-brand-primary/30 pl-3">
                            {thread.replies.map((reply) => (
                              <li key={reply.replyId} className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-text-main">
                                    {reply.authorName ?? "Member"}
                                  </span>
                                  {reply.isInstructorAnswer ? (
                                    <Badge tone="teal">Instructor Answer</Badge>
                                  ) : null}
                                </div>
                                <p className="text-text-secondary">{reply.body}</p>
                              </li>
                            ))}
                          </ul>
                        ) : null}

                        <div className="flex items-end gap-2 pt-1">
                          <div className="flex-1">
                            <Input
                              label="Reply"
                              placeholder="Write a helpful answer..."
                              value={replyDrafts[thread.id] ?? ""}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [thread.id]: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={discussionBusy}
                            onClick={() => void handleReplyDiscussion(thread.id)}
                          >
                            Reply
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </Container>

      <Modal
        open={Boolean(celebrationCert)}
        onClose={() => setCelebrationCert(null)}
        title="Course Completed!"
        description="Your SkillSphere completion certificate has been generated."
      >
        {celebrationCert ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-teal-200 bg-teal-50 p-5 text-center dark:border-teal-800/60 dark:bg-teal-950/40">
              <Award
                className="mx-auto h-10 w-10 text-teal-700 dark:text-teal-300"
                aria-hidden="true"
              />
              <p className="mt-3 text-lg font-bold text-text-main">
                {celebrationCert.courseTitleSnapshot}
              </p>
              <p className="mt-1 text-xs text-text-secondary">
                Awarded to <strong>{celebrationCert.learnerNameSnapshot}</strong> • Certificate ID:{" "}
                <strong className="text-text-main">{celebrationCert.certificateNumber}</strong>
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setCelebrationCert(null)}>
                Stay in Player
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={pdfDownloading}
                onClick={() => void handleDownloadCertificatePdf(celebrationCert.certificateNumber)}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {pdfDownloading ? "Downloading..." : "Download PDF"}
              </Button>
              <LinkButton
                to={`/certificates/${celebrationCert.certificateNumber}`}
                variant="primary"
                size="sm"
              >
                Verify Certificate
              </LinkButton>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
