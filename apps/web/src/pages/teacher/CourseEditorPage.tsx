import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type {
  CategoryDto,
  CourseCurrency,
  CourseDetailDto,
  LessonType,
  QuizQuestionType,
  TopicDifficulty,
} from "@skillsphere/shared-types";
import {
  coursePricingSchema,
  createCourseSchema,
  updateCourseCurriculumSchema,
  upsertAssessmentSchema,
  upsertAssignmentSchema,
} from "@skillsphere/validation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  ImagePlus,
  Plus,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { SearchableCategorySelect } from "@/components/courses/SearchableCategorySelect";
import { PageMeta } from "@/components/common/PageMeta";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ApiClientError } from "@/services/apiClient";
import {
  createTeacherCourse,
  fetchTeacherCourseThumbnailBlob,
  getTeacherCourseDetail,
  listPublicCategories,
  removeTeacherThumbnail,
  submitTeacherCourse,
  updateTeacherCourse,
  updateTeacherCurriculum,
  uploadTeacherLessonMedia,
  uploadTeacherThumbnail,
} from "@/services/courseService";
import {
  createAdminCourse,
  fetchAdminCourseThumbnailBlob,
  getAdminAssessment,
  getAdminAssignment,
  getAdminStudioCourseDetail,
  publishAdminCourse,
  removeAdminThumbnail,
  updateAdminCourse,
  updateAdminCurriculum,
  uploadAdminLessonMedia,
  uploadAdminThumbnail,
  upsertAdminAssessment,
  upsertAdminAssignment,
} from "@/services/adminService";
import { generateAdminQuizDraft, generateTeacherQuizDraft } from "@/services/aiService";
import {
  getTeacherAssessment,
  getTeacherAssignment,
  upsertTeacherAssessment,
  upsertTeacherAssignment,
} from "@/services/learningService";
import { usePlatformStore } from "@/store/platformStore";
import { formatCoursePrice, resolveMediaSrc } from "@/utils/courseFormat";

type EditorTab = "basic" | "pricing" | "thumbnail" | "curriculum";

const EDITOR_STEPS: Array<{ id: EditorTab; step: number; label: string }> = [
  { id: "basic", step: 1, label: "1. Basic Info" },
  { id: "pricing", step: 2, label: "2. Pricing" },
  { id: "thumbnail", step: 3, label: "3. Thumbnail" },
  { id: "curriculum", step: 4, label: "4. Curriculum" },
];

const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024;
const ALLOWED_THUMBNAIL_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

function sanitizePriceInput(raw: string): string | null {
  if (raw === "") return "";
  if (/^\d{0,6}(\.\d{0,2})?$/.test(raw)) return raw;
  return null;
}

function sanitizeDiscountInput(raw: string): string | null {
  if (raw === "") return "";
  if (/^\d{0,2}$/.test(raw)) return raw;
  return null;
}

interface DraftLesson {
  lessonId?: string;
  title: string;
  description: string;
  type: LessonType;
  durationMinutes: number;
  isFreePreview: boolean;
  isMandatory: boolean;
  mediaAssetKey: string;
  captionsVtt: string;
}

type PendingCurriculumRemoval =
  | { kind: "section"; sectionIndex: number; title: string; lessonCount: number }
  | { kind: "lesson"; sectionIndex: number; lessonIndex: number; title: string }
  | null;

interface DraftSection {
  sectionId?: string;
  title: string;
  description: string;
  lessons: DraftLesson[];
}

function splitCommaOrLines(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function CourseEditorPage({ mode = "teacher" }: { mode?: "teacher" | "admin" } = {}) {
  const isAdminMode = mode === "admin";
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const configuredCurrency = usePlatformStore((state) => state.settings?.defaultCurrency ?? "INR");
  const loadPlatformConfig = usePlatformStore((state) => state.loadPlatformConfig);

  const [activeTab, setActiveTab] = useState<EditorTab>("basic");
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const categoriesLoadedRef = useRef(false);
  const [course, setCourse] = useState<CourseDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [language, setLanguage] = useState("English");
  const [outcomesText, setOutcomesText] = useState("");
  const [tagsText, setTagsText] = useState("");

  const [isFree, setIsFree] = useState(true);
  const [amount, setAmount] = useState("0");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [currency, setCurrency] = useState<CourseCurrency>(configuredCurrency);
  const currencyTouchedRef = useRef(false);
  const [priceFieldError, setPriceFieldError] = useState<string | null>(null);

  const [requireAllMandatoryLessons, setRequireAllMandatoryLessons] = useState(true);
  const [requireAllQuizzesPassed, setRequireAllQuizzesPassed] = useState(true);
  const [minimumQuizPassingPercent, setMinimumQuizPassingPercent] = useState("70");
  const [requireFinalAssessment, setRequireFinalAssessment] = useState(false);
  const [finalAssessmentLessonId, setFinalAssessmentLessonId] = useState("");
  const [mediaUploadBusyId, setMediaUploadBusyId] = useState<string | null>(null);

  const [selectedThumbnail, setSelectedThumbnail] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null);
  const [savedThumbnailBlobUrl, setSavedThumbnailBlobUrl] = useState<string | null>(null);
  const [thumbnailUploadProgress, setThumbnailUploadProgress] = useState<number | null>(null);
  const thumbnailInputRef = useRef<HTMLInputElement | null>(null);
  const savingLockRef = useRef(false);

  const [sections, setSections] = useState<DraftSection[]>([
    {
      title: "Module 1: Introduction",
      description: "",
      lessons: [
        {
          title: "Course Overview",
          description: "",
          type: "video",
          durationMinutes: 5,
          isFreePreview: true,
          isMandatory: true,
          mediaAssetKey: "",
          captionsVtt: "",
        },
      ],
    },
  ]);
  const [pendingRemoval, setPendingRemoval] = useState<PendingCurriculumRemoval>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [quizLessonId, setQuizLessonId] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState("Lesson Quiz");
  const [quizPassingScore, setQuizPassingScore] = useState("70");
  const [quizMaxAttempts, setQuizMaxAttempts] = useState("");
  const [quizTimeLimit, setQuizTimeLimit] = useState("");
  const [aiQuizDifficulty, setAiQuizDifficulty] = useState<TopicDifficulty>("intermediate");
  const [aiQuizCount, setAiQuizCount] = useState("5");
  const [aiGeneratingQuiz, setAiGeneratingQuiz] = useState(false);
  const [quizModalError, setQuizModalError] = useState<string | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<
    Array<{
      questionId?: string;
      type: QuizQuestionType;
      prompt: string;
      optionsText: string;
      correctOptionIndex: number;
      correctOptionIndices: number[];
      acceptedAnswersText: string;
      explanation: string;
    }>
  >([
    {
      type: "single_choice",
      prompt: "",
      optionsText: "Option A\nOption B",
      correctOptionIndex: 0,
      correctOptionIndices: [0],
      acceptedAnswersText: "",
      explanation: "",
    },
  ]);

  const [assignmentLessonId, setAssignmentLessonId] = useState<string | null>(null);
  const [assignmentTitle, setAssignmentTitle] = useState("Course Assignment");
  const [assignmentInstructions, setAssignmentInstructions] = useState("");
  const [assignmentDueAt, setAssignmentDueAt] = useState("");
  const [assignmentMaxPoints, setAssignmentMaxPoints] = useState("100");
  const [assignmentAllowText, setAssignmentAllowText] = useState(true);
  const [assignmentAllowFile, setAssignmentAllowFile] = useState(true);
  const [assignmentModalError, setAssignmentModalError] = useState<string | null>(null);

  const openAssignmentModal = async (lessonId: string, lessonTitle: string) => {
    if (!course) return;
    setAssignmentModalError(null);
    setAssignmentLessonId(lessonId);
    setAssignmentTitle(`${lessonTitle} Brief`);
    setAssignmentInstructions("");
    setAssignmentDueAt("");
    setAssignmentMaxPoints("100");
    setAssignmentAllowText(true);
    setAssignmentAllowFile(true);
    try {
      const existing = isAdminMode
        ? await getAdminAssignment(course.id, lessonId)
        : await getTeacherAssignment(course.id, lessonId);
      setAssignmentTitle(existing.title);
      setAssignmentInstructions(existing.instructions);
      setAssignmentDueAt(existing.dueAt ? existing.dueAt.slice(0, 16) : "");
      setAssignmentMaxPoints(String(existing.maxPoints));
      setAssignmentAllowText(existing.allowTextSubmission);
      setAssignmentAllowFile(existing.allowFileUpload);
    } catch {
      // No saved assignment brief yet; keep fresh defaults
    }
  };

  const handleSaveAssignment = async () => {
    if (!course || !assignmentLessonId) return;
    setError(null);
    setAssignmentModalError(null);
    setNotice(null);

    const parsed = upsertAssignmentSchema.safeParse({
      title: assignmentTitle.trim(),
      instructions: assignmentInstructions.trim(),
      dueAt: assignmentDueAt.trim() ? new Date(assignmentDueAt).toISOString() : null,
      maxPoints: Number(assignmentMaxPoints) || 100,
      allowTextSubmission: assignmentAllowText,
      allowFileUpload: assignmentAllowFile,
    });

    if (!parsed.success) {
      setAssignmentModalError(
        parsed.error.issues[0]?.message ?? "Review your assignment settings.",
      );
      return;
    }

    setIsSaving(true);
    try {
      if (isAdminMode) {
        await upsertAdminAssignment(course.id, assignmentLessonId, parsed.data);
      } else {
        await upsertTeacherAssignment(course.id, assignmentLessonId, parsed.data);
      }
      setAssignmentLessonId(null);
      setNotice("Lesson assignment brief saved.");
    } catch (err) {
      setAssignmentModalError(
        err instanceof ApiClientError ? err.message : "Could not save assignment brief.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const openQuizModal = async (lessonId: string, lessonTitle: string) => {
    if (!course) return;
    setQuizLessonId(lessonId);
    setQuizTitle(`${lessonTitle} Assessment`);
    setQuizPassingScore("70");
    setQuizMaxAttempts("");
    setQuizTimeLimit("");
    setQuizQuestions([
      {
        type: "single_choice",
        prompt: "",
        optionsText: "Option A\nOption B",
        correctOptionIndex: 0,
        correctOptionIndices: [0],
        acceptedAnswersText: "",
        explanation: "",
      },
    ]);
    try {
      const existing = isAdminMode
        ? await getAdminAssessment(course.id, lessonId)
        : await getTeacherAssessment(course.id, lessonId);
      setQuizTitle(existing.title);
      setQuizPassingScore(String(existing.passingScorePercent));
      setQuizMaxAttempts(existing.maxAttempts ? String(existing.maxAttempts) : "");
      setQuizTimeLimit(existing.timeLimitMinutes ? String(existing.timeLimitMinutes) : "");
      setQuizQuestions(
        existing.questions.map((q) => ({
          questionId: q.questionId,
          type: q.type ?? "single_choice",
          prompt: q.prompt,
          optionsText: q.options.join("\n"),
          correctOptionIndex: q.correctOptionIndex,
          correctOptionIndices: q.correctOptionIndices ?? [q.correctOptionIndex],
          acceptedAnswersText: (q.acceptedAnswers ?? []).join("\n"),
          explanation: q.explanation ?? "",
        })),
      );
    } catch {
      // No existing quiz yet; start with blank template.
    }
  };

  const handleSaveQuiz = async () => {
    if (!course || !quizLessonId) return;
    setError(null);
    setQuizModalError(null);
    setNotice(null);

    const parsed = upsertAssessmentSchema.safeParse({
      title: quizTitle.trim(),
      description: "",
      passingScorePercent: Number(quizPassingScore),
      maxAttempts: quizMaxAttempts.trim() ? Number(quizMaxAttempts) : null,
      timeLimitMinutes: quizTimeLimit.trim() ? Number(quizTimeLimit) : null,
      questions: quizQuestions.map((q) => {
        const optionList =
          q.type === "true_false"
            ? ["True", "False"]
            : q.type === "short_answer"
              ? []
              : q.optionsText
                  .split("\n")
                  .map((line) => line.trim())
                  .filter(Boolean);
        return {
          ...(q.questionId ? { questionId: q.questionId } : {}),
          type: q.type,
          prompt: q.prompt.trim(),
          options: optionList,
          correctOptionIndex: q.type === "short_answer" ? 0 : Number(q.correctOptionIndex),
          ...(q.type === "multiple_select"
            ? {
                correctOptionIndices: q.correctOptionIndices.filter(
                  (idx) => idx >= 0 && idx < optionList.length,
                ),
              }
            : {}),
          ...(q.type === "short_answer"
            ? {
                acceptedAnswers: q.acceptedAnswersText
                  .split("\n")
                  .map((line) => line.trim())
                  .filter(Boolean),
              }
            : {}),
          explanation: q.explanation.trim(),
        };
      }),
    });

    if (!parsed.success) {
      setQuizModalError(parsed.error.issues[0]?.message ?? "Review your quiz fields.");
      return;
    }

    setIsSaving(true);
    try {
      if (isAdminMode) {
        await upsertAdminAssessment(course.id, quizLessonId, parsed.data);
      } else {
        await upsertTeacherAssessment(course.id, quizLessonId, parsed.data);
      }
      setQuizLessonId(null);
      setNotice("Lesson quiz assessment saved.");
    } catch (err) {
      setQuizModalError(err instanceof ApiClientError ? err.message : "Could not save quiz.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerateAiQuiz = async () => {
    if (!course || !quizLessonId) return;
    setError(null);
    setQuizModalError(null);
    setNotice(null);
    setAiGeneratingQuiz(true);
    try {
      const payload = {
        courseId: course.id,
        lessonId: quizLessonId,
        topicFocus: quizTitle.trim(),
        questionCount: Math.max(1, Math.min(10, Number(aiQuizCount) || 5)),
        difficulty: aiQuizDifficulty,
      };
      const draft = isAdminMode
        ? await generateAdminQuizDraft(payload)
        : await generateTeacherQuizDraft(payload);
      setQuizTitle(draft.title);
      setQuizPassingScore(String(draft.passingScorePercent));
      setQuizQuestions(
        draft.questions.map((q) => ({
          type: "single_choice",
          prompt: q.prompt,
          optionsText: q.options.join("\n"),
          correctOptionIndex: q.correctOptionIndex,
          correctOptionIndices: [q.correctOptionIndex],
          acceptedAnswersText: "",
          explanation: q.explanation,
        })),
      );
      setNotice("AI quiz draft populated! Review the questions below before saving.");
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Could not generate AI quiz draft.";
      setQuizModalError(msg);
    } finally {
      setAiGeneratingQuiz(false);
    }
  };

  const hydrateCourse = useCallback((loaded: CourseDetailDto) => {
    setCourse(loaded);
    setTitle(loaded.title);
    setSubtitle(loaded.subtitle);
    setDescription(loaded.description);
    if (loaded.categoryId) {
      setCategories((prev) => {
        if (prev.some((c) => c.id === loaded.categoryId)) return prev;
        const synthetic: CategoryDto = {
          id: loaded.categoryId,
          name: loaded.categoryName ?? "Assigned Category",
          slug: loaded.categorySlug ?? "",
          description: "Previously assigned category (currently inactive).",
          icon: "BookOpen",
          parentId: null,
          parentName: null,
          courseCount: 1,
          isActive: false,
          displayOrder: 999,
          createdAt: loaded.createdAt,
          updatedAt: loaded.updatedAt,
        };
        return [...prev, synthetic];
      });
    }
    setCategoryId(loaded.categoryId);
    setLanguage(loaded.language);
    setOutcomesText(loaded.learningOutcomes.join("\n"));
    setTagsText(loaded.tags.join(", "));
    setIsFree(loaded.pricing.isFree);
    setAmount(String(loaded.pricing.amount));
    setDiscountPercent(String(loaded.pricing.discountPercent ?? 0));
    setCurrency(loaded.pricing.currency);
    currencyTouchedRef.current = true;
    setPriceFieldError(null);
    if (loaded.certificateSettings) {
      setRequireAllMandatoryLessons(loaded.certificateSettings.requireAllMandatoryLessons);
      setRequireAllQuizzesPassed(loaded.certificateSettings.requireAllQuizzesPassed);
      setMinimumQuizPassingPercent(
        String(loaded.certificateSettings.minimumQuizPassingPercent ?? 70),
      );
      setRequireFinalAssessment(loaded.certificateSettings.requireFinalAssessment);
      setFinalAssessmentLessonId(loaded.certificateSettings.finalAssessmentLessonId ?? "");
    }
    if (loaded.sections.length > 0) {
      setSections(
        loaded.sections.map((sec) => ({
          sectionId: sec.sectionId,
          title: sec.title,
          description: sec.description,
          lessons: sec.lessons.map((les) => ({
            lessonId: les.lessonId,
            title: les.title,
            description: les.description,
            type: les.type,
            durationMinutes: les.durationMinutes,
            isFreePreview: les.isFreePreview,
            isMandatory: les.isMandatory !== false,
            mediaAssetKey: les.mediaAssetKey ?? "",
            captionsVtt: les.captionsVtt ?? "",
          })),
        })),
      );
    }
  }, []);

  useEffect(() => {
    void loadPlatformConfig();
  }, [loadPlatformConfig]);

  useEffect(() => {
    if (!course && !currencyTouchedRef.current) {
      setCurrency(configuredCurrency);
    }
  }, [configuredCurrency, course]);

  useEffect(() => {
    return () => {
      if (thumbnailPreviewUrl) {
        URL.revokeObjectURL(thumbnailPreviewUrl);
      }
    };
  }, [thumbnailPreviewUrl]);

  useEffect(() => {
    let active = true;
    if (!course?.id || !course.thumbnailUrl || course.status === "published") {
      setSavedThumbnailBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return () => {
        active = false;
      };
    }

    const loader = isAdminMode
      ? fetchAdminCourseThumbnailBlob(course.id)
      : fetchTeacherCourseThumbnailBlob(course.id);

    loader
      .then((blob) => {
        if (!active) return;
        const objUrl = URL.createObjectURL(blob);
        setSavedThumbnailBlobUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return objUrl;
        });
        setThumbnailPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
      })
      .catch(() => {
        if (!active) return;
        setSavedThumbnailBlobUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
      });

    return () => {
      active = false;
    };
  }, [course?.id, course?.status, course?.thumbnailUrl, isAdminMode]);

  useEffect(() => {
    return () => {
      if (savedThumbnailBlobUrl) {
        URL.revokeObjectURL(savedThumbnailBlobUrl);
      }
    };
  }, [savedThumbnailBlobUrl]);

  const prevCourseIdRef = useRef<string | undefined>(courseId);

  useEffect(() => {
    const prevId = prevCourseIdRef.current;
    prevCourseIdRef.current = courseId;
    if (prevId && !courseId) {
      setCourse(null);
      setTitle("");
      setSubtitle("");
      setDescription("");
      setOutcomesText("");
      setTagsText("");
      setIsFree(true);
      setAmount("0");
      setDiscountPercent("0");
      currencyTouchedRef.current = false;
      setCurrency(configuredCurrency);
      setSelectedThumbnail(null);
      setThumbnailPreviewUrl(null);
      setSavedThumbnailBlobUrl(null);
      setPriceFieldError(null);
      setNotice(null);
      setError(null);
    }
  }, [configuredCurrency, courseId]);

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const cats = await listPublicCategories();
      categoriesLoadedRef.current = true;
      setCategories((prev) => {
        const merged = [...cats];
        for (const existing of prev) {
          if (!existing.isActive && !merged.some((m) => m.id === existing.id)) {
            merged.push(existing);
          }
        }
        return merged;
      });
      setCategoryId((prevId) => {
        if (prevId) return prevId;
        return cats[0]?.id ?? "";
      });
    } catch (err) {
      setCategoriesError(
        err instanceof ApiClientError ? err.message : "Could not load active categories.",
      );
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const shouldFetchCourse = Boolean(courseId && course?.id !== courseId);
    if (!shouldFetchCourse && categoriesLoadedRef.current) {
      return () => {
        active = false;
      };
    }

    setIsLoading(true);
    if (!categoriesLoadedRef.current) {
      setCategoriesLoading(true);
      setCategoriesError(null);
    }
    Promise.all([
      categoriesLoadedRef.current
        ? Promise.resolve(null)
        : listPublicCategories().catch((err) => {
            if (active) {
              setCategoriesError(
                err instanceof ApiClientError ? err.message : "Could not load active categories.",
              );
            }
            return [] as CategoryDto[];
          }),
      shouldFetchCourse && courseId
        ? isAdminMode
          ? getAdminStudioCourseDetail(courseId)
          : getTeacherCourseDetail(courseId)
        : Promise.resolve(null),
    ])
      .then(([cats, loadedCourse]) => {
        if (!active) return;
        if (cats) {
          categoriesLoadedRef.current = true;
          setCategoriesLoading(false);
          setCategories(cats);
          if (!course && !loadedCourse && cats[0]) {
            setCategoryId((prev) => prev || cats[0]!.id);
          }
        }
        if (loadedCourse) {
          hydrateCourse(loadedCourse);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiClientError ? err.message : "Unable to load course studio.");
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
          setCategoriesLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [course, courseId, hydrateCourse, isAdminMode]);

  const isEditable =
    !course ||
    (isAdminMode
      ? course.status !== "archived"
      : course.status === "draft" || course.status === "rejected");

  const validateBasicStep = (): string | null => {
    if (title.trim().length < 5) return "Course title must be at least 5 characters.";
    if (subtitle.trim().length < 10) return "Course subtitle must be at least 10 characters.";
    if (description.trim().length < 30) {
      return "Full course description must be at least 30 characters.";
    }
    if (!categoryId) return "Please select an active course category.";
    if (language.trim().length < 2) return "Course language is required.";
    return null;
  };

  const validatePricingStep = (): string | null => {
    if (isFree) {
      setPriceFieldError(null);
      return null;
    }
    const trimmed = amount.trim();
    if (!trimmed) {
      const msg = "Please enter a course price greater than 0 for paid courses.";
      setPriceFieldError(msg);
      return msg;
    }
    const parsedNum = Number(trimmed);
    const discNum = Number(discountPercent.trim() || "0");
    const parsed = coursePricingSchema.safeParse({
      isFree: false,
      amount: parsedNum,
      discountPercent: Number.isFinite(discNum) ? discNum : -1,
      currency,
    });
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "Enter a valid positive course price.";
      setPriceFieldError(msg);
      return msg;
    }
    setPriceFieldError(null);
    return null;
  };

  const buildMetadataPayload = () => {
    const trimmedAmount = amount.trim();
    const numericAmount = isFree ? 0 : trimmedAmount === "" ? Number.NaN : Number(trimmedAmount);
    const numericDiscount = isFree ? 0 : Number(discountPercent.trim() || "0");

    return {
      title: title.trim(),
      subtitle: subtitle.trim(),
      description: description.trim(),
      categoryId,
      language: language.trim(),
      pricing: {
        isFree,
        amount: numericAmount,
        discountPercent: Number.isFinite(numericDiscount) ? numericDiscount : 0,
        currency,
      },
      certificateSettings: {
        requireAllMandatoryLessons,
        requireAllQuizzesPassed,
        minimumQuizPassingPercent: Number(minimumQuizPassingPercent) || 70,
        requireFinalAssessment,
        finalAssessmentLessonId: finalAssessmentLessonId.trim() || null,
      },
      learningOutcomes: splitCommaOrLines(outcomesText),
      tags: splitCommaOrLines(tagsText),
    };
  };

  const buildCurriculumPayload = () => ({
    sections: sections.map((sec, sIdx) => ({
      ...(sec.sectionId ? { sectionId: sec.sectionId } : {}),
      title: sec.title.trim(),
      description: sec.description.trim(),
      order: sIdx,
      lessons: sec.lessons.map((les, lIdx) => ({
        ...(les.lessonId ? { lessonId: les.lessonId } : {}),
        title: les.title.trim(),
        description: les.description.trim(),
        type: les.type,
        durationMinutes: Number(les.durationMinutes),
        isFreePreview: les.isFreePreview,
        isMandatory: les.isMandatory,
        mediaAssetKey: les.mediaAssetKey.trim() || null,
        captionsVtt: les.captionsVtt.trim() || null,
        order: lIdx,
      })),
    })),
  });

  const handleSaveMetadata = async (options?: { includeCurriculum?: boolean }) => {
    if (savingLockRef.current) return;
    setNotice(null);
    setError(null);

    const basicError = validateBasicStep();
    if (basicError) {
      setError(basicError);
      setActiveTab("basic");
      return;
    }
    const pricingError = validatePricingStep();
    if (pricingError) {
      setError(pricingError);
      setActiveTab("pricing");
      return;
    }

    const payload = buildMetadataPayload();
    const parsed = createCourseSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please complete required course details.");
      return;
    }

    let parsedCurriculum: ReturnType<typeof updateCourseCurriculumSchema.safeParse> | null = null;
    if (options?.includeCurriculum) {
      parsedCurriculum = updateCourseCurriculumSchema.safeParse(buildCurriculumPayload());
      if (!parsedCurriculum.success) {
        setError(
          parsedCurriculum.error.issues[0]?.message ?? "Review your section and lesson fields.",
        );
        return;
      }
    }

    savingLockRef.current = true;
    setIsSaving(true);
    try {
      const hadExistingCourse = Boolean(course);
      let savedCourse = course
        ? isAdminMode
          ? await updateAdminCourse(course.id, parsed.data)
          : await updateTeacherCourse(course.id, parsed.data)
        : isAdminMode
          ? await createAdminCourse(parsed.data)
          : await createTeacherCourse(parsed.data);

      if (selectedThumbnail) {
        setThumbnailUploadProgress(10);
        savedCourse = isAdminMode
          ? await uploadAdminThumbnail(
              savedCourse.id,
              selectedThumbnail,
              setThumbnailUploadProgress,
            )
          : await uploadTeacherThumbnail(
              savedCourse.id,
              selectedThumbnail,
              setThumbnailUploadProgress,
            );
        setSelectedThumbnail(null);
        setThumbnailUploadProgress(null);
      }

      if (parsedCurriculum?.success) {
        savedCourse = isAdminMode
          ? await updateAdminCurriculum(savedCourse.id, parsedCurriculum.data)
          : await updateTeacherCurriculum(savedCourse.id, parsedCurriculum.data);
      }

      hydrateCourse(savedCourse);
      setNotice(
        !hadExistingCourse
          ? "Course draft created and saved! All steps have been preserved."
          : options?.includeCurriculum
            ? "Course draft and curriculum saved."
            : "Course details & pricing saved.",
      );
      if (!hadExistingCourse) {
        navigate(
          isAdminMode
            ? `/admin/courses/${savedCourse.id}/edit`
            : `/teacher/courses/${savedCourse.id}/edit`,
          { replace: true },
        );
      }
    } catch (err) {
      setThumbnailUploadProgress(null);
      setError(err instanceof ApiClientError ? err.message : "Could not save course.");
    } finally {
      savingLockRef.current = false;
      setIsSaving(false);
    }
  };

  const handleSaveCurriculum = async () => {
    await handleSaveMetadata({ includeCurriculum: true });
  };

  const handleSelectThumbnailFile = (file: File | null) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    if (!ALLOWED_THUMBNAIL_TYPES.has(file.type)) {
      setError("Please select a valid PNG, JPEG, or WEBP thumbnail image.");
      return;
    }
    if (file.size > MAX_THUMBNAIL_BYTES) {
      setError("Thumbnail image must be 5 MB or smaller.");
      return;
    }
    setSelectedThumbnail(file);
    setThumbnailPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const handleUploadThumbnail = async () => {
    if (savingLockRef.current) return;
    if (!course) {
      setError(
        "Your cover image is staged for upload. Save your draft (or complete Basic Info and click Save Draft) to attach it to the course.",
      );
      return;
    }
    if (!selectedThumbnail) {
      setError("Choose a PNG, JPEG, or WEBP image first.");
      return;
    }
    savingLockRef.current = true;
    setNotice(null);
    setError(null);
    setIsSaving(true);
    setThumbnailUploadProgress(10);
    try {
      const updated = isAdminMode
        ? await uploadAdminThumbnail(course.id, selectedThumbnail, setThumbnailUploadProgress)
        : await uploadTeacherThumbnail(course.id, selectedThumbnail, setThumbnailUploadProgress);
      hydrateCourse(updated);
      setSelectedThumbnail(null);
      setNotice("Course thumbnail uploaded.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Thumbnail upload failed.");
    } finally {
      savingLockRef.current = false;
      setThumbnailUploadProgress(null);
      setIsSaving(false);
    }
  };

  const handleRemoveThumbnail = async () => {
    if (savingLockRef.current) return;
    setNotice(null);
    setError(null);

    if (selectedThumbnail) {
      setSelectedThumbnail(null);
      setThumbnailPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
      setNotice("Staged thumbnail cleared.");
      if (!course?.thumbnailUrl) return;
    }

    if (!course?.thumbnailUrl) return;
    savingLockRef.current = true;
    setIsSaving(true);
    try {
      const updated = isAdminMode
        ? await removeAdminThumbnail(course.id)
        : await removeTeacherThumbnail(course.id);
      hydrateCourse(updated);
      setSavedThumbnailBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
      setNotice("Course thumbnail removed.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not remove thumbnail.");
    } finally {
      savingLockRef.current = false;
      setIsSaving(false);
    }
  };

  const goToStep = (targetTab: EditorTab) => {
    const currentIndex = EDITOR_STEPS.findIndex((s) => s.id === activeTab);
    const targetIndex = EDITOR_STEPS.findIndex((s) => s.id === targetTab);
    setError(null);

    if (targetIndex > currentIndex) {
      if (currentIndex <= 0 && targetIndex >= 1) {
        const basicErr = validateBasicStep();
        if (basicErr) {
          setError(basicErr);
          return;
        }
      }
      if (currentIndex <= 1 && targetIndex >= 2) {
        const pricingErr = validatePricingStep();
        if (pricingErr) {
          setError(pricingErr);
          return;
        }
      }
    }

    setActiveTab(targetTab);
  };

  const handleUploadLessonMedia = async (lessonId: string, file: File) => {
    if (!course) {
      setError("Save your course draft first before uploading lesson media.");
      return;
    }
    setNotice(null);
    setError(null);
    setMediaUploadBusyId(lessonId);
    try {
      const updated = isAdminMode
        ? await uploadAdminLessonMedia(course.id, lessonId, file)
        : await uploadTeacherLessonMedia(course.id, lessonId, file);
      hydrateCourse(updated);
      setNotice("Lesson media uploaded and ready for student playback.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Lesson media upload failed.");
    } finally {
      setMediaUploadBusyId(null);
    }
  };

  const handleSubmitForReview = async () => {
    if (!course) return;
    setNotice(null);
    setError(null);
    setIsSaving(true);
    try {
      if (isAdminMode) {
        const published = await publishAdminCourse(course.id);
        hydrateCourse(published);
        setNotice("Course published immediately and is now live in the catalog.");
      } else {
        const submitted = await submitTeacherCourse(course.id);
        hydrateCourse(submitted);
        setNotice("Course submitted to administrators for publication moderation.");
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Ensure course metadata and curriculum are saved before submitting.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const temp = next[index]!;
      next[index] = next[target]!;
      next[target] = temp;
      return next;
    });
  };

  const moveLesson = (sectionIndex: number, lessonIndex: number, delta: -1 | 1) => {
    setSections((prev) =>
      prev.map((sec, si) => {
        if (si !== sectionIndex) return sec;
        const target = lessonIndex + delta;
        if (target < 0 || target >= sec.lessons.length) return sec;
        const nextLessons = [...sec.lessons];
        const temp = nextLessons[lessonIndex]!;
        nextLessons[lessonIndex] = nextLessons[target]!;
        nextLessons[target] = temp;
        return { ...sec, lessons: nextLessons };
      }),
    );
  };

  const handleConfirmRemoval = () => {
    if (!pendingRemoval) return;
    if (pendingRemoval.kind === "section") {
      setSections((prev) => prev.filter((_, idx) => idx !== pendingRemoval.sectionIndex));
    } else {
      setSections((prev) =>
        prev.map((sec, si) =>
          si === pendingRemoval.sectionIndex
            ? {
                ...sec,
                lessons: sec.lessons.filter((_, li) => li !== pendingRemoval.lessonIndex),
              }
            : sec,
        ),
      );
    }
    setPendingRemoval(null);
  };

  return (
    <div className="bg-surface-bg py-10 sm:py-14">
      <PageMeta
        title={course ? `Edit: ${course.title}` : "Create Course"}
        description="Author structured SkillSphere courses, curricula, pricing, and submit for moderation."
      />
      <Container className="max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SectionHeading
            eyebrow={isAdminMode ? "Admin Course Studio" : "Course Studio"}
            title={course ? course.title : "Create New Course Draft"}
            description={
              isAdminMode
                ? "Create or edit SkillSphere courses directly, attach videos/resources, configure completion rules, and publish immediately."
                : "Configure course details, pricing, cover artwork, and structured sections before moderation review."
            }
          />
          <div className="flex items-center gap-2">
            {course ? <Badge tone="blue">{course.status.replace("_", " ")}</Badge> : null}
            <LinkButton
              to={isAdminMode ? "/admin?section=courses" : "/teacher/dashboard"}
              variant="outline"
              size="sm"
            >
              {isAdminMode ? "Back to Admin Panel" : "Back to Studio"}
            </LinkButton>
          </div>
        </div>

        {course?.moderationNotes &&
        (course.status === "rejected" || course.status === "suspended") ? (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">Moderation Feedback</p>
              <p className="mt-1 text-xs">{course.moderationNotes}</p>
            </div>
          </div>
        ) : null}

        {notice ? (
          <div
            role="status"
            className="mt-6 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900"
          >
            {notice}
          </div>
        ) : null}
        {error ? (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          >
            {error}
          </div>
        ) : null}

        {isLoading ? (
          <Card className="mt-6">
            <CardContent>
              <p className="text-sm text-text-secondary">Loading course studio...</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Editor Steps */}
            <div
              className="mt-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
              role="tablist"
              aria-label="Course editor sections"
            >
              {EDITOR_STEPS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => goToStep(tab.id)}
                    className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                      isActive
                        ? "bg-brand-primary text-white shadow-sm"
                        : "border border-border-subtle bg-surface-card text-text-secondary hover:border-brand-primary/40 hover:text-text-main"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === "basic" ? (
              <Card className="mt-4">
                <CardContent className="space-y-5">
                  <div className="border-b border-border-subtle pb-3">
                    <h2 className="text-base font-bold text-text-main">Basic Course Information</h2>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      Describe what students will learn and classify your course under an active
                      SkillSphere category.
                    </p>
                  </div>
                  <Input
                    label="Course Title"
                    required
                    disabled={!isEditable}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Full-Stack TypeScript Architecture"
                  />
                  <Input
                    label="Course Subtitle"
                    required
                    disabled={!isEditable}
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Concise one-sentence value proposition for learners..."
                  />
                  <Textarea
                    label="Full Course Description"
                    rows={5}
                    required
                    disabled={!isEditable}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Explain the skills, projects, and practical outcomes students gain..."
                  />
                  <div className="grid gap-5 md:grid-cols-2">
                    <SearchableCategorySelect
                      categories={categories}
                      value={categoryId}
                      onChange={setCategoryId}
                      disabled={!isEditable}
                      isLoading={categoriesLoading}
                      loadError={categoriesError}
                      onRetry={() => void loadCategories()}
                      required
                      label="Category"
                    />
                    <Input
                      label="Language"
                      required
                      disabled={!isEditable}
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      hint="Primary instruction language (e.g., English, Hindi, Spanish)"
                    />
                  </div>
                  <Textarea
                    label="Learning Outcomes (one per line)"
                    rows={3}
                    disabled={!isEditable}
                    value={outcomesText}
                    onChange={(e) => setOutcomesText(e.target.value)}
                    placeholder={
                      "Design production-ready REST APIs\nWrite automated unit and integration tests"
                    }
                  />
                  <Input
                    label="Tags (comma-separated)"
                    disabled={!isEditable}
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="TypeScript, Node.js, Testing"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
                    {isEditable ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isSaving}
                        onClick={() => void handleSaveMetadata()}
                      >
                        <Save className="h-4 w-4" aria-hidden="true" />
                        {isSaving ? "Saving..." : course ? "Save Draft" : "Create Draft"}
                      </Button>
                    ) : (
                      <span />
                    )}
                    <Button type="button" variant="primary" onClick={() => goToStep("pricing")}>
                      Next: Pricing
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {activeTab === "pricing" ? (
              <Card className="mt-4">
                <CardContent className="space-y-5">
                  <div className="border-b border-border-subtle pb-3">
                    <h2 className="text-base font-bold text-text-main">Course Pricing</h2>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      Choose whether learners can enroll for free or purchase full access at your
                      configured price.
                    </p>
                  </div>

                  <div>
                    <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-text-secondary">
                      Course Pricing Type <span className="text-red-500">*</span>
                    </span>
                    <div
                      className="grid gap-3 sm:grid-cols-2"
                      role="radiogroup"
                      aria-label="Course pricing type"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isFree}
                        disabled={!isEditable}
                        onClick={() => {
                          setIsFree(true);
                          setAmount("0");
                          setDiscountPercent("0");
                          setPriceFieldError(null);
                        }}
                        className={`flex items-start justify-between rounded-xl border p-4 text-left transition ${
                          isFree
                            ? "border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/20"
                            : "border-border-subtle bg-surface-bg hover:border-brand-primary/40"
                        } disabled:cursor-not-allowed disabled:opacity-60`}
                      >
                        <div>
                          <p className="text-sm font-bold text-text-main">Free Course</p>
                          <p className="mt-1 text-xs text-text-secondary">
                            Open enrollment at zero cost to attract a broad learner audience.
                          </p>
                        </div>
                        <Badge tone={isFree ? "teal" : "neutral"}>Free</Badge>
                      </button>

                      <button
                        type="button"
                        role="radio"
                        aria-checked={!isFree}
                        disabled={!isEditable}
                        onClick={() => {
                          setIsFree(false);
                          setAmount((prev) => (prev === "0" ? "" : prev));
                          setPriceFieldError(null);
                        }}
                        className={`flex items-start justify-between rounded-xl border p-4 text-left transition ${
                          !isFree
                            ? "border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/20"
                            : "border-border-subtle bg-surface-bg hover:border-brand-primary/40"
                        } disabled:cursor-not-allowed disabled:opacity-60`}
                      >
                        <div>
                          <p className="text-sm font-bold text-text-main">Paid Course</p>
                          <p className="mt-1 text-xs text-text-secondary">
                            Set a one-time enrollment fee with optional promotional discount.
                          </p>
                        </div>
                        <Badge tone={!isFree ? "violet" : "neutral"}>Paid</Badge>
                      </button>
                    </div>
                  </div>

                  {(() => {
                    const parsedRaw = Number(amount.trim());
                    const parsedDisc = Number(discountPercent.trim() || "0");
                    const hasValidNum =
                      !isFree &&
                      amount.trim() !== "" &&
                      Number.isFinite(parsedRaw) &&
                      parsedRaw > 0;
                    const effectiveDiscount =
                      !isFree && Number.isFinite(parsedDisc)
                        ? Math.min(90, Math.max(0, Math.trunc(parsedDisc)))
                        : 0;
                    const finalAmount = hasValidNum
                      ? Number((parsedRaw * (1 - effectiveDiscount / 100)).toFixed(2))
                      : 0;

                    return (
                      <>
                        <div className="grid gap-4 sm:grid-cols-3">
                          <Input
                            label="Course Price Amount"
                            type="text"
                            inputMode="decimal"
                            required={!isFree}
                            disabled={!isEditable || isFree}
                            value={isFree ? "0" : amount}
                            error={!isFree ? (priceFieldError ?? undefined) : undefined}
                            placeholder={isFree ? "0" : "e.g., 1499 or 49.99"}
                            hint={
                              isFree
                                ? "Free courses are automatically priced at 0."
                                : "Enter amount up to 2 decimal places (e.g., 1499 or 49.99)."
                            }
                            onChange={(e) => {
                              const next = sanitizePriceInput(e.target.value);
                              if (next !== null) {
                                setAmount(next);
                                if (priceFieldError) setPriceFieldError(null);
                              }
                            }}
                            onBlur={() => {
                              if (!isFree && amount.trim() !== "") {
                                void validatePricingStep();
                              }
                            }}
                          />
                          <Input
                            label="Discount (%)"
                            type="text"
                            inputMode="numeric"
                            disabled={!isEditable || isFree}
                            value={isFree ? "0" : discountPercent}
                            placeholder="0"
                            hint="Optional 0–90% promotional discount."
                            onChange={(e) => {
                              const next = sanitizeDiscountInput(e.target.value);
                              if (next !== null) {
                                setDiscountPercent(next);
                              }
                            }}
                          />
                          <Select
                            label="Currency"
                            disabled={!isEditable || isFree}
                            value={currency}
                            onChange={(e) => {
                              currencyTouchedRef.current = true;
                              setCurrency(e.target.value as CourseCurrency);
                            }}
                          >
                            <option value="INR">INR (₹)</option>
                            <option value="USD">USD ($)</option>
                          </Select>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg px-4 py-3">
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                              Final Learner Price
                            </p>
                            {isFree ? (
                              <p className="text-base font-bold text-teal-700">Free Enrollment</p>
                            ) : hasValidNum ? (
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="text-lg font-extrabold text-text-main">
                                  {formatCoursePrice({
                                    pricing: {
                                      isFree: false,
                                      amount: finalAmount,
                                      currency,
                                    },
                                  })}
                                </span>
                                {effectiveDiscount > 0 ? (
                                  <>
                                    <span className="text-xs text-text-secondary line-through">
                                      {formatCoursePrice({
                                        pricing: {
                                          isFree: false,
                                          amount: parsedRaw,
                                          currency,
                                        },
                                      })}
                                    </span>
                                    <Badge tone="teal">{effectiveDiscount}% off</Badge>
                                  </>
                                ) : null}
                              </div>
                            ) : (
                              <p className="text-sm font-medium text-text-secondary">
                                Enter a valid positive amount above
                              </p>
                            )}
                          </div>
                          {isFree ? (
                            <Badge tone="teal">FREE</Badge>
                          ) : (
                            <Badge tone="violet">{currency}</Badge>
                          )}
                        </div>
                      </>
                    );
                  })()}

                  <div className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4">
                    <div>
                      <h3 className="text-sm font-bold text-text-main">
                        Certificate &amp; Completion Rules
                      </h3>
                      <p className="text-xs text-text-secondary">
                        Define how progress percentage and certificate eligibility are calculated
                        for enrolled students.
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="flex items-center gap-2 text-xs font-medium text-text-main">
                        <input
                          type="checkbox"
                          checked={requireAllMandatoryLessons}
                          disabled={!isEditable}
                          onChange={(e) => setRequireAllMandatoryLessons(e.target.checked)}
                        />
                        Require 100% of mandatory lessons completed
                      </label>
                      <label className="flex items-center gap-2 text-xs font-medium text-text-main">
                        <input
                          type="checkbox"
                          checked={requireAllQuizzesPassed}
                          disabled={!isEditable}
                          onChange={(e) => setRequireAllQuizzesPassed(e.target.checked)}
                        />
                        Require all quizzes passed
                      </label>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label="Minimum Quiz Passing Score (%)"
                        type="number"
                        min={1}
                        max={100}
                        disabled={!isEditable}
                        value={minimumQuizPassingPercent}
                        onChange={(e) => setMinimumQuizPassingPercent(e.target.value)}
                      />
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-xs font-medium text-text-main">
                          <input
                            type="checkbox"
                            checked={requireFinalAssessment}
                            disabled={!isEditable}
                            onChange={(e) => setRequireFinalAssessment(e.target.checked)}
                          />
                          Require designated final assessment
                        </label>
                        {requireFinalAssessment ? (
                          <Select
                            label="Final Assessment Lesson"
                            disabled={!isEditable}
                            value={finalAssessmentLessonId}
                            onChange={(e) => setFinalAssessmentLessonId(e.target.value)}
                          >
                            <option value="">Select quiz lesson...</option>
                            {sections
                              .flatMap((s) => s.lessons)
                              .filter((l) => Boolean(l.lessonId) && l.type === "quiz")
                              .map((l) => (
                                <option key={l.lessonId} value={l.lessonId}>
                                  {l.title}
                                </option>
                              ))}
                          </Select>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
                    <Button type="button" variant="outline" onClick={() => goToStep("basic")}>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Previous: Basic Info
                    </Button>
                    <div className="flex flex-wrap items-center gap-3">
                      {isEditable ? (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={isSaving}
                          onClick={() => void handleSaveMetadata()}
                        >
                          <Save className="h-4 w-4" aria-hidden="true" />
                          {isSaving ? "Saving..." : "Save Draft"}
                        </Button>
                      ) : null}
                      <Button type="button" variant="primary" onClick={() => goToStep("thumbnail")}>
                        Next: Thumbnail
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {activeTab === "thumbnail" ? (
              <Card className="mt-4">
                <CardContent className="space-y-5">
                  <div className="border-b border-border-subtle pb-3">
                    <h2 className="text-base font-bold text-text-main">Course Cover Image</h2>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      Upload a PNG, JPEG, or WEBP image (max 5 MB). Verified via server magic-byte
                      checks and saved with your course draft.
                    </p>
                  </div>

                  {(() => {
                    const effectivePreviewSrc =
                      thumbnailPreviewUrl ??
                      savedThumbnailBlobUrl ??
                      resolveMediaSrc(course?.status === "published" ? course.thumbnailUrl : null);

                    return effectivePreviewSrc ? (
                      <div className="space-y-2">
                        <img
                          src={effectivePreviewSrc}
                          alt="Course cover thumbnail preview"
                          className="max-h-64 w-full max-w-md rounded-xl border border-border-subtle object-cover shadow-sm"
                        />
                        {selectedThumbnail ? (
                          <p className="flex items-center gap-1.5 text-xs font-medium text-brand-primary">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Staged image: {selectedThumbnail.name} (
                            {Math.max(1, Math.round(selectedThumbnail.size / 1024))} KB)
                            {!course ? " — will upload automatically when you save the draft." : ""}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <div className="flex max-w-md flex-col items-center justify-center rounded-xl border-2 border-dashed border-border-subtle bg-surface-bg px-6 py-10 text-center">
                        <ImagePlus className="h-8 w-8 text-text-secondary" aria-hidden="true" />
                        <p className="mt-2 text-sm font-semibold text-text-main">
                          No cover image selected yet
                        </p>
                        <p className="mt-1 text-xs text-text-secondary">
                          Recommended ratio 16:9 (1280×720), PNG, JPEG, or WEBP up to 5 MB.
                        </p>
                      </div>
                    );
                  })()}

                  {thumbnailUploadProgress !== null ? (
                    <div className="max-w-md space-y-1">
                      <div className="flex justify-between text-xs font-medium text-text-secondary">
                        <span>Uploading thumbnail...</span>
                        <span>{thumbnailUploadProgress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full bg-brand-primary transition-all duration-200"
                          style={{ width: `${thumbnailUploadProgress}%` }}
                        />
                      </div>
                    </div>
                  ) : null}

                  {isEditable ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-subtle bg-surface-bg px-4 py-2 text-xs font-semibold text-text-main transition hover:border-brand-primary/50 hover:bg-surface-muted">
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        {selectedThumbnail || course?.thumbnailUrl
                          ? "Replace Image"
                          : "Choose Image"}
                        <input
                          ref={thumbnailInputRef}
                          aria-label="Course thumbnail file"
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                          onChange={(e) => {
                            handleSelectThumbnailFile(e.target.files?.[0] ?? null);
                          }}
                          className="sr-only"
                        />
                      </label>
                      {course ? (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={isSaving || !selectedThumbnail}
                          onClick={() => void handleUploadThumbnail()}
                        >
                          <ImagePlus className="h-4 w-4" aria-hidden="true" />
                          {isSaving ? "Uploading..." : "Upload Cover"}
                        </Button>
                      ) : null}
                      {selectedThumbnail || course?.thumbnailUrl ? (
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={isSaving}
                          onClick={() => void handleRemoveThumbnail()}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" aria-hidden="true" />
                          Remove Thumbnail
                        </Button>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
                    <Button type="button" variant="outline" onClick={() => goToStep("pricing")}>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Previous: Pricing
                    </Button>
                    <div className="flex flex-wrap items-center gap-3">
                      {isEditable ? (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={isSaving}
                          onClick={() => void handleSaveMetadata()}
                        >
                          <Save className="h-4 w-4" aria-hidden="true" />
                          {isSaving ? "Saving..." : "Save Draft"}
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() => goToStep("curriculum")}
                      >
                        Next: Curriculum
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {activeTab === "curriculum" ? (
              <Card className="mt-4">
                <CardContent className="space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-text-main">Curriculum Builder</h2>
                      <p className="text-xs text-text-secondary">
                        Organize sections & lessons. Only lessons flagged Free Preview expose
                        preview asset keys publicly.
                      </p>
                    </div>
                    {isEditable ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setSections((prev) => [
                            ...prev,
                            {
                              title: `Module ${prev.length + 1}`,
                              description: "",
                              lessons: [],
                            },
                          ])
                        }
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add Section
                      </Button>
                    ) : null}
                  </div>

                  <div className="space-y-4">
                    {sections.map((section, sIdx) => (
                      <div
                        key={`sec-${sIdx}`}
                        className="space-y-3 rounded-xl border border-border-subtle bg-surface-bg p-4"
                      >
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-end justify-between gap-3">
                            <div className="flex-1">
                              <Input
                                label={`Section ${sIdx + 1} Title`}
                                disabled={!isEditable}
                                value={section.title}
                                onChange={(e) =>
                                  setSections((prev) =>
                                    prev.map((item, idx) =>
                                      idx === sIdx ? { ...item, title: e.target.value } : item,
                                    ),
                                  )
                                }
                              />
                            </div>
                            {isEditable ? (
                              <div className="flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label="Move section up"
                                  disabled={sIdx === 0}
                                  onClick={() => moveSection(sIdx, -1)}
                                >
                                  <ArrowUp className="h-4 w-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label="Move section down"
                                  disabled={sIdx === sections.length - 1}
                                  onClick={() => moveSection(sIdx, 1)}
                                >
                                  <ArrowDown className="h-4 w-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label="Remove section"
                                  onClick={() => {
                                    if (section.sectionId || section.lessons.length > 0) {
                                      setPendingRemoval({
                                        kind: "section",
                                        sectionIndex: sIdx,
                                        title: section.title || `Module ${sIdx + 1}`,
                                        lessonCount: section.lessons.length,
                                      });
                                    } else {
                                      setSections((prev) => prev.filter((_, idx) => idx !== sIdx));
                                    }
                                  }}
                                >
                                  <Trash2 className="h-4 w-4 text-red-600" />
                                </Button>
                              </div>
                            ) : null}
                          </div>
                          <Input
                            label="Module Description (optional)"
                            disabled={!isEditable}
                            placeholder="Summarize what students master in this module..."
                            value={section.description}
                            onChange={(e) =>
                              setSections((prev) =>
                                prev.map((item, idx) =>
                                  idx === sIdx ? { ...item, description: e.target.value } : item,
                                ),
                              )
                            }
                          />
                        </div>

                        <div className="space-y-2 pl-2">
                          {section.lessons.map((lesson, lIdx) => (
                            <div
                              key={`les-${sIdx}-${lIdx}`}
                              className="grid gap-3 rounded-lg border border-border-subtle bg-surface-card p-3 sm:grid-cols-12 sm:items-end"
                            >
                              <div className="sm:col-span-4">
                                <Input
                                  label="Lesson Title"
                                  disabled={!isEditable}
                                  value={lesson.title}
                                  onChange={(e) =>
                                    setSections((prev) =>
                                      prev.map((s, si) =>
                                        si === sIdx
                                          ? {
                                              ...s,
                                              lessons: s.lessons.map((l, li) =>
                                                li === lIdx ? { ...l, title: e.target.value } : l,
                                              ),
                                            }
                                          : s,
                                      ),
                                    )
                                  }
                                />
                              </div>
                              <div className="sm:col-span-2">
                                <Select
                                  label="Type"
                                  disabled={!isEditable}
                                  value={lesson.type}
                                  onChange={(e) =>
                                    setSections((prev) =>
                                      prev.map((s, si) =>
                                        si === sIdx
                                          ? {
                                              ...s,
                                              lessons: s.lessons.map((l, li) =>
                                                li === lIdx
                                                  ? { ...l, type: e.target.value as LessonType }
                                                  : l,
                                              ),
                                            }
                                          : s,
                                      ),
                                    )
                                  }
                                >
                                  <option value="video">Video Lesson</option>
                                  <option value="article">Text / Article Lesson</option>
                                  <option value="resource">PDF / Resource Lesson</option>
                                  <option value="quiz">Quiz</option>
                                  <option value="assignment">Assignment</option>
                                  <option value="live">Live Class</option>
                                </Select>
                              </div>
                              <div className="sm:col-span-2">
                                <Input
                                  label="Minutes"
                                  type="number"
                                  min={1}
                                  disabled={!isEditable}
                                  value={lesson.durationMinutes}
                                  onChange={(e) =>
                                    setSections((prev) =>
                                      prev.map((s, si) =>
                                        si === sIdx
                                          ? {
                                              ...s,
                                              lessons: s.lessons.map((l, li) =>
                                                li === lIdx
                                                  ? {
                                                      ...l,
                                                      durationMinutes: Number(e.target.value),
                                                    }
                                                  : l,
                                              ),
                                            }
                                          : s,
                                      ),
                                    )
                                  }
                                />
                              </div>
                              <div className="sm:col-span-3 flex flex-wrap items-center gap-2">
                                <label className="flex items-center gap-2 text-xs font-medium text-text-main">
                                  <input
                                    type="checkbox"
                                    disabled={!isEditable}
                                    checked={lesson.isFreePreview}
                                    onChange={(e) =>
                                      setSections((prev) =>
                                        prev.map((s, si) =>
                                          si === sIdx
                                            ? {
                                                ...s,
                                                lessons: s.lessons.map((l, li) =>
                                                  li === lIdx
                                                    ? { ...l, isFreePreview: e.target.checked }
                                                    : l,
                                                ),
                                              }
                                            : s,
                                        ),
                                      )
                                    }
                                  />
                                  Free Preview
                                </label>
                                <label className="flex items-center gap-2 text-xs font-medium text-text-main">
                                  <input
                                    type="checkbox"
                                    disabled={!isEditable}
                                    checked={lesson.isMandatory}
                                    onChange={(e) =>
                                      setSections((prev) =>
                                        prev.map((s, si) =>
                                          si === sIdx
                                            ? {
                                                ...s,
                                                lessons: s.lessons.map((l, li) =>
                                                  li === lIdx
                                                    ? { ...l, isMandatory: e.target.checked }
                                                    : l,
                                                ),
                                              }
                                            : s,
                                        ),
                                      )
                                    }
                                  />
                                  Mandatory
                                </label>
                                {lesson.type === "quiz" && lesson.lessonId && course ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      void openQuizModal(lesson.lessonId!, lesson.title)
                                    }
                                  >
                                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    Edit Quiz
                                  </Button>
                                ) : null}
                                {lesson.type === "assignment" && lesson.lessonId && course ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                      void openAssignmentModal(lesson.lessonId!, lesson.title)
                                    }
                                  >
                                    <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                                    Edit Assignment
                                  </Button>
                                ) : null}
                              </div>
                              <div className="sm:col-span-1 flex items-center justify-end gap-0.5">
                                {isEditable ? (
                                  <>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      aria-label={`Move ${lesson.title || "lesson"} up`}
                                      disabled={lIdx === 0}
                                      onClick={() => moveLesson(sIdx, lIdx, -1)}
                                    >
                                      <ArrowUp className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      aria-label={`Move ${lesson.title || "lesson"} down`}
                                      disabled={lIdx === section.lessons.length - 1}
                                      onClick={() => moveLesson(sIdx, lIdx, 1)}
                                    >
                                      <ArrowDown className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      aria-label="Remove lesson"
                                      onClick={() => {
                                        if (lesson.lessonId || lesson.mediaAssetKey) {
                                          setPendingRemoval({
                                            kind: "lesson",
                                            sectionIndex: sIdx,
                                            lessonIndex: lIdx,
                                            title: lesson.title || `Lesson ${lIdx + 1}`,
                                          });
                                        } else {
                                          setSections((prev) =>
                                            prev.map((s, si) =>
                                              si === sIdx
                                                ? {
                                                    ...s,
                                                    lessons: s.lessons.filter(
                                                      (_, li) => li !== lIdx,
                                                    ),
                                                  }
                                                : s,
                                            ),
                                          );
                                        }
                                      }}
                                    >
                                      <Trash2 className="h-4 w-4 text-red-600" />
                                    </Button>
                                  </>
                                ) : null}
                              </div>
                              <div className="sm:col-span-7">
                                <Input
                                  label="Lesson Notes / Reading Summary"
                                  disabled={!isEditable}
                                  value={lesson.description}
                                  placeholder="Optional notes, reading content, or instructions..."
                                  onChange={(e) =>
                                    setSections((prev) =>
                                      prev.map((s, si) =>
                                        si === sIdx
                                          ? {
                                              ...s,
                                              lessons: s.lessons.map((l, li) =>
                                                li === lIdx
                                                  ? { ...l, description: e.target.value }
                                                  : l,
                                              ),
                                            }
                                          : s,
                                      ),
                                    )
                                  }
                                />
                              </div>
                              <div className="sm:col-span-5 space-y-1">
                                <span className="block text-xs font-semibold text-text-main">
                                  Lesson Media (MP4 video / PDF / Image, max 25 MB)
                                </span>
                                {lesson.type === "quiz" ? (
                                  <p className="text-[11px] text-text-secondary">
                                    Quizzes use the interactive Quiz Builder.
                                  </p>
                                ) : lesson.lessonId && course && isEditable ? (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-bg px-2.5 py-1.5 text-xs font-semibold text-text-main hover:bg-surface-muted">
                                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                      {mediaUploadBusyId === lesson.lessonId
                                        ? "Uploading..."
                                        : lesson.mediaAssetKey
                                          ? "Replace Media"
                                          : "Upload Media"}
                                      <input
                                        type="file"
                                        accept=".mp4,.pdf,.png,.jpg,.jpeg,.webp,video/mp4,application/pdf,image/png,image/jpeg,image/webp"
                                        className="sr-only"
                                        disabled={mediaUploadBusyId === lesson.lessonId}
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file && lesson.lessonId) {
                                            void handleUploadLessonMedia(lesson.lessonId, file);
                                          }
                                          e.target.value = "";
                                        }}
                                      />
                                    </label>
                                    {lesson.mediaAssetKey ? (
                                      <Badge tone="teal">Media attached</Badge>
                                    ) : (
                                      <span className="text-[11px] text-text-secondary">
                                        No file attached
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <p className="text-[11px] text-text-secondary">
                                    {lesson.mediaAssetKey
                                      ? "Media attached."
                                      : "Save curriculum first to upload media."}
                                  </p>
                                )}
                              </div>
                              {lesson.type === "video" ? (
                                <div className="sm:col-span-12">
                                  <Textarea
                                    label="Subtitles / Captions (Optional WebVTT)"
                                    rows={2}
                                    disabled={!isEditable}
                                    placeholder={
                                      "WEBVTT\n\n00:00.000 --> 00:05.000\nWelcome to this lesson..."
                                    }
                                    value={lesson.captionsVtt}
                                    onChange={(e) =>
                                      setSections((prev) =>
                                        prev.map((s, si) =>
                                          si === sIdx
                                            ? {
                                                ...s,
                                                lessons: s.lessons.map((l, li) =>
                                                  li === lIdx
                                                    ? { ...l, captionsVtt: e.target.value }
                                                    : l,
                                                ),
                                              }
                                            : s,
                                        ),
                                      )
                                    }
                                  />
                                </div>
                              ) : null}
                            </div>
                          ))}

                          {isEditable ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setSections((prev) =>
                                  prev.map((s, si) =>
                                    si === sIdx
                                      ? {
                                          ...s,
                                          lessons: [
                                            ...s.lessons,
                                            {
                                              title: `Lesson ${s.lessons.length + 1}`,
                                              description: "",
                                              type: "video",
                                              durationMinutes: 10,
                                              isFreePreview: false,
                                              isMandatory: true,
                                              mediaAssetKey: "",
                                              captionsVtt: "",
                                            },
                                          ],
                                        }
                                      : s,
                                  ),
                                )
                              }
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              Add Lesson
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
                    <Button type="button" variant="outline" onClick={() => goToStep("thumbnail")}>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Previous: Thumbnail
                    </Button>
                    {isEditable ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isSaving}
                        onClick={() => void handleSaveCurriculum()}
                      >
                        <Save className="h-4 w-4" aria-hidden="true" />
                        {isSaving ? "Saving..." : "Save Draft & Curriculum"}
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {course && isEditable ? (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface-card p-4">
                <p className="text-xs text-text-secondary">
                  {isAdminMode
                    ? "Ready to go live? Admin Studio courses publish directly without moderation delay."
                    : "Ready for publication review? Ensure metadata, pricing, and at least 1 section with 1 lesson are saved first."}
                </p>
                <Button
                  type="button"
                  variant="primary"
                  disabled={isSaving}
                  onClick={() => void handleSubmitForReview()}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {isAdminMode ? "Publish Course Immediately" : "Submit Course for Review"}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </Container>

      <Modal
        open={Boolean(quizLessonId)}
        onClose={() => {
          setQuizModalError(null);
          setQuizLessonId(null);
        }}
        title="Quiz Assessment Builder"
        description="Configure questions, passing score, and max attempts for this quiz lesson."
      >
        <div className="space-y-4">
          {quizModalError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {quizModalError}
            </div>
          ) : null}
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-brand-primary/20 bg-brand-primary/5 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-text-main">
                AI Difficulty
                <select
                  value={aiQuizDifficulty}
                  onChange={(e) => setAiQuizDifficulty(e.target.value as TopicDifficulty)}
                  className="ml-2 rounded-lg border border-border-subtle bg-surface-card px-2 py-1 text-xs"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-text-main">
                Questions
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={aiQuizCount}
                  onChange={(e) => setAiQuizCount(e.target.value)}
                  className="ml-2 w-14 rounded-lg border border-border-subtle bg-surface-card px-2 py-1 text-xs"
                />
              </label>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={aiGeneratingQuiz}
              onClick={() => void handleGenerateAiQuiz()}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {aiGeneratingQuiz ? "Generating Draft..." : "Generate Quiz with AI"}
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <Input
                label="Quiz Title"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
              />
            </div>
            <Input
              label="Pass Score (%)"
              type="number"
              min={1}
              max={100}
              value={quizPassingScore}
              onChange={(e) => setQuizPassingScore(e.target.value)}
            />
            <Input
              label="Max Attempts (opt.)"
              type="number"
              min={1}
              value={quizMaxAttempts}
              onChange={(e) => setQuizMaxAttempts(e.target.value)}
            />
            <div className="sm:col-span-2">
              <Input
                label="Time Limit (minutes, optional)"
                type="number"
                min={1}
                max={300}
                placeholder="No limit"
                value={quizTimeLimit}
                onChange={(e) => setQuizTimeLimit(e.target.value)}
              />
            </div>
          </div>

          {quizQuestions.map((q, qIdx) => {
            const parsedOpts =
              q.type === "true_false"
                ? ["True", "False"]
                : q.optionsText
                    .split("\n")
                    .map((line) => line.trim())
                    .filter(Boolean);
            return (
              <div
                key={`qq-${qIdx}`}
                className="space-y-2.5 rounded-xl border border-border-subtle bg-surface-bg p-3"
              >
                <div className="grid gap-2 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-4">
                    <Select
                      label={`Question ${qIdx + 1} Type`}
                      value={q.type}
                      onChange={(e) => {
                        const nextType = e.target.value as QuizQuestionType;
                        setQuizQuestions((prev) =>
                          prev.map((item, idx) =>
                            idx === qIdx
                              ? {
                                  ...item,
                                  type: nextType,
                                  optionsText:
                                    nextType === "true_false"
                                      ? "True\nFalse"
                                      : item.optionsText || "Option A\nOption B",
                                  correctOptionIndex: 0,
                                  correctOptionIndices: [0],
                                }
                              : item,
                          ),
                        );
                      }}
                    >
                      <option value="single_choice">Single Choice</option>
                      <option value="multiple_select">Multiple Select</option>
                      <option value="true_false">True / False</option>
                      <option value="short_answer">Short Answer</option>
                    </Select>
                  </div>
                  <div className={quizQuestions.length > 1 ? "sm:col-span-7" : "sm:col-span-8"}>
                    <Input
                      label={`Question ${qIdx + 1}`}
                      value={q.prompt}
                      onChange={(e) =>
                        setQuizQuestions((prev) =>
                          prev.map((item, idx) =>
                            idx === qIdx ? { ...item, prompt: e.target.value } : item,
                          ),
                        )
                      }
                    />
                  </div>
                  {quizQuestions.length > 1 ? (
                    <div className="sm:col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove question ${qIdx + 1}`}
                        onClick={() =>
                          setQuizQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))
                        }
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  ) : null}
                </div>

                {q.type === "short_answer" ? (
                  <Textarea
                    label="Accepted Answers (one per line, case-insensitive)"
                    rows={2}
                    placeholder="TypeScript compiler\ntsc"
                    value={q.acceptedAnswersText}
                    onChange={(e) =>
                      setQuizQuestions((prev) =>
                        prev.map((item, idx) =>
                          idx === qIdx ? { ...item, acceptedAnswersText: e.target.value } : item,
                        ),
                      )
                    }
                  />
                ) : q.type === "true_false" ? (
                  <Select
                    label="Correct Statement"
                    value={String(q.correctOptionIndex)}
                    onChange={(e) =>
                      setQuizQuestions((prev) =>
                        prev.map((item, idx) =>
                          idx === qIdx
                            ? { ...item, correctOptionIndex: Number(e.target.value) }
                            : item,
                        ),
                      )
                    }
                  >
                    <option value="0">True</option>
                    <option value="1">False</option>
                  </Select>
                ) : (
                  <>
                    <Textarea
                      label="Options (one per line, 2-6 lines)"
                      rows={3}
                      value={q.optionsText}
                      onChange={(e) =>
                        setQuizQuestions((prev) =>
                          prev.map((item, idx) =>
                            idx === qIdx ? { ...item, optionsText: e.target.value } : item,
                          ),
                        )
                      }
                    />
                    {q.type === "multiple_select" ? (
                      <div className="space-y-1">
                        <span className="block text-xs font-semibold text-text-main">
                          Correct Options (select all that apply)
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {parsedOpts.map((optLabel, oIdx) => {
                            const checked = q.correctOptionIndices.includes(oIdx);
                            return (
                              <label
                                key={oIdx}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-card px-2.5 py-1 text-xs"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setQuizQuestions((prev) =>
                                      prev.map((item, idx) => {
                                        if (idx !== qIdx) return item;
                                        const next = checked
                                          ? item.correctOptionIndices.filter((i) => i !== oIdx)
                                          : [...item.correctOptionIndices, oIdx];
                                        return { ...item, correctOptionIndices: next };
                                      }),
                                    )
                                  }
                                />
                                <span>
                                  Opt {oIdx + 1}: {optLabel.slice(0, 32)}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <Select
                        label="Correct Option"
                        value={String(q.correctOptionIndex)}
                        onChange={(e) =>
                          setQuizQuestions((prev) =>
                            prev.map((item, idx) =>
                              idx === qIdx
                                ? { ...item, correctOptionIndex: Number(e.target.value) }
                                : item,
                            ),
                          )
                        }
                      >
                        {parsedOpts.map((optLabel, oIdx) => (
                          <option key={oIdx} value={String(oIdx)}>
                            Option {oIdx + 1}: {optLabel.slice(0, 48)}
                          </option>
                        ))}
                      </Select>
                    )}
                  </>
                )}

                <Input
                  label="Explanation (optional)"
                  value={q.explanation}
                  onChange={(e) =>
                    setQuizQuestions((prev) =>
                      prev.map((item, idx) =>
                        idx === qIdx ? { ...item, explanation: e.target.value } : item,
                      ),
                    )
                  }
                />
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setQuizQuestions((prev) => [
                  ...prev,
                  {
                    type: "single_choice",
                    prompt: "",
                    optionsText: "Option A\nOption B",
                    correctOptionIndex: 0,
                    correctOptionIndices: [0],
                    acceptedAnswersText: "",
                    explanation: "",
                  },
                ])
              }
            >
              Add Question
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setQuizLessonId(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isSaving}
                onClick={() => void handleSaveQuiz()}
              >
                Save Quiz
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(assignmentLessonId)}
        onClose={() => {
          setAssignmentModalError(null);
          setAssignmentLessonId(null);
        }}
        title="Assignment Brief Builder"
        description="Configure submission requirements, due date, and maximum points."
      >
        <div className="space-y-4">
          {assignmentModalError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {assignmentModalError}
            </div>
          ) : null}
          <Input
            label="Assignment Title"
            value={assignmentTitle}
            onChange={(e) => setAssignmentTitle(e.target.value)}
          />
          <Textarea
            label="Instructions & Deliverables"
            rows={4}
            placeholder="Describe what learners should build, write, or attach..."
            value={assignmentInstructions}
            onChange={(e) => setAssignmentInstructions(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Max Points"
              type="number"
              min={1}
              max={1000}
              value={assignmentMaxPoints}
              onChange={(e) => setAssignmentMaxPoints(e.target.value)}
            />
            <Input
              label="Due Date & Time (optional)"
              type="datetime-local"
              value={assignmentDueAt}
              onChange={(e) => setAssignmentDueAt(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-text-main">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={assignmentAllowText}
                onChange={(e) => setAssignmentAllowText(e.target.checked)}
              />
              Allow Written Response
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={assignmentAllowFile}
                onChange={(e) => setAssignmentAllowFile(e.target.checked)}
              />
              Allow File Upload (PDF / Image)
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setAssignmentLessonId(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={isSaving}
              onClick={() => void handleSaveAssignment()}
            >
              Save Assignment Brief
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(pendingRemoval)}
        onClose={() => setPendingRemoval(null)}
        title={
          pendingRemoval?.kind === "section" ? "Confirm Module Removal" : "Confirm Lesson Removal"
        }
        description="Safely review before removing existing curriculum content."
      >
        {pendingRemoval ? (
          <div className="space-y-4">
            <p className="text-sm text-text-secondary">
              {pendingRemoval.kind === "section" ? (
                <>
                  Remove module <strong className="text-text-main">{pendingRemoval.title}</strong>{" "}
                  and its <strong>{pendingRemoval.lessonCount}</strong> lesson(s)? Remember to click
                  Save Curriculum to apply changes.
                </>
              ) : (
                <>
                  Remove lesson <strong className="text-text-main">{pendingRemoval.title}</strong>?
                  Any uploaded media or quiz link on this lesson will be detached once you save the
                  curriculum.
                </>
              )}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setPendingRemoval(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="bg-red-600 hover:bg-red-700"
                onClick={handleConfirmRemoval}
              >
                Remove
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
