import { useMemo, useState } from "react";
import type {
  CategoryDto,
  CommunityReportDto,
  CourseDetailDto,
  CourseModerationAction,
  CourseReportDto,
  CourseStatus,
  CourseSummaryDto,
} from "@skillsphere/shared-types";
import type { AdminCreateCategoryInput, AdminUpdateCategoryInput } from "@skillsphere/validation";
import {
  Archive,
  BarChart3,
  BookOpen,
  BrainCircuit,
  Briefcase,
  Calculator,
  CheckCircle2,
  Cloud,
  Code2,
  Database,
  Edit3,
  Eye,
  Flag,
  FolderTree,
  Gamepad2,
  Globe,
  Megaphone,
  Palette,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button, LinkButton } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { Modal } from "@/components/ui/Modal";
import { CATEGORY_ICON_OPTIONS, formatCourseLevel, formatCoursePrice } from "@/utils/courseFormat";

const CATEGORY_ICON_COMPONENTS: Record<string, typeof BookOpen> = {
  BookOpen,
  Code2,
  Globe,
  BrainCircuit,
  BarChart3,
  ShieldCheck,
  Cloud,
  Database,
  Palette,
  Briefcase,
  Megaphone,
  Sparkles,
  TrendingUp,
  Smartphone,
  Gamepad2,
  Calculator,
};

interface AdminCoursesPanelProps {
  courses: CourseSummaryDto[];
  categories: CategoryDto[];
  courseReports: CourseReportDto[];
  communityReports: CommunityReportDto[];
  search: string;
  statusFilter: string;
  busy: boolean;
  onSearchChange: (v: string) => void;
  onStatusFilterChange: (v: string) => void;
  onFilterSubmit: () => void;
  onPreviewCourse: (courseId: string) => void;
  onCourseAction: (
    course: CourseSummaryDto,
    action: "publish" | "unpublish" | "archive" | "restore" | "delete",
  ) => void;
  onModerateCourse: (courseId: string, action: CourseModerationAction, notes?: string) => void;
  onAssignCourseCategory?: (courseId: string, categoryId: string) => Promise<void>;
  onCreateCategory: (
    input: AdminCreateCategoryInput | string,
    legacyDescription?: string,
  ) => Promise<void>;
  onUpdateCategory?: (id: string, input: AdminUpdateCategoryInput) => Promise<void>;
  onToggleCategory: (category: CategoryDto) => Promise<void>;
  onDeleteCategory?: (id: string, reassignToId?: string) => Promise<void>;
  onResolveCourseReport: (
    reportId: string,
    status: "resolved" | "dismissed",
    notes: string,
  ) => void;
  onResolveCommunityReport: (
    reportId: string,
    status: "resolved" | "dismissed",
    notes: string,
  ) => void;
  previewCourseDetail?: CourseDetailDto | null;
}

type CategoryStatusFilter = "all" | "active" | "hidden" | "top_level" | "subcategories";

export function AdminCoursesPanel({
  courses,
  categories,
  courseReports,
  communityReports,
  search,
  statusFilter,
  busy,
  onSearchChange,
  onStatusFilterChange,
  onFilterSubmit,
  onPreviewCourse,
  onCourseAction,
  onModerateCourse,
  onAssignCourseCategory,
  onCreateCategory,
  onUpdateCategory,
  onToggleCategory,
  onDeleteCategory,
  onResolveCourseReport,
  onResolveCommunityReport,
}: AdminCoursesPanelProps) {
  const [subTab, setSubTab] = useState<"catalog" | "categories" | "reports">("catalog");

  // Category create/edit form states
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [catName, setCatName] = useState("");
  const [catDescription, setCatDescription] = useState("");
  const [catIcon, setCatIcon] = useState("BookOpen");
  const [catParentId, setCatParentId] = useState("");
  const [catOrder, setCatOrder] = useState(String(categories.length + 1));
  const [catActive, setCatActive] = useState(true);

  // Category search/filter
  const [catSearch, setCatSearch] = useState("");
  const [catFilter, setCatFilter] = useState<CategoryStatusFilter>("all");

  // Delete + reassign modal
  const [deleteTarget, setDeleteTarget] = useState<CategoryDto | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState("");

  // Course category reassignment modal
  const [courseAssignTarget, setCourseAssignTarget] = useState<CourseSummaryDto | null>(null);
  const [selectedCourseCatId, setSelectedCourseCatId] = useState("");

  const [moderationNotes, setModerationNotes] = useState("");
  const [reportNotes, setReportNotes] = useState("");

  const openCourseReports = courseReports.filter((r) => r.status === "open").length;
  const openCommunityReports = communityReports.filter((r) => r.status === "open").length;

  const topLevelCategories = useMemo(
    () => categories.filter((c) => !c.parentId && c.id !== editingCategoryId),
    [categories, editingCategoryId],
  );

  const filteredCategories = useMemo(() => {
    const q = catSearch.trim().toLowerCase();
    return categories.filter((cat) => {
      if (catFilter === "active" && !cat.isActive) return false;
      if (catFilter === "hidden" && cat.isActive) return false;
      if (catFilter === "top_level" && cat.parentId) return false;
      if (catFilter === "subcategories" && !cat.parentId) return false;
      if (!q) return true;
      return (
        cat.name.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        cat.description.toLowerCase().includes(q) ||
        (cat.parentName ?? "").toLowerCase().includes(q)
      );
    });
  }, [catFilter, catSearch, categories]);

  const activeReplacementCategories = useMemo(() => {
    if (!deleteTarget) return [];
    return categories.filter((c) => c.id !== deleteTarget.id && c.isActive);
  }, [categories, deleteTarget]);

  const resetCategoryForm = () => {
    setEditingCategoryId(null);
    setCatName("");
    setCatDescription("");
    setCatIcon("BookOpen");
    setCatParentId("");
    setCatOrder(String(categories.length + 1));
    setCatActive(true);
  };

  const startEditingCategory = (cat: CategoryDto) => {
    setEditingCategoryId(cat.id);
    setCatName(cat.name);
    setCatDescription(cat.description);
    setCatIcon(cat.icon || "BookOpen");
    setCatParentId(cat.parentId ?? "");
    setCatOrder(String(cat.displayOrder ?? 0));
    setCatActive(cat.isActive);
  };

  const handleSaveCategoryForm = async () => {
    const trimmedName = catName.trim();
    const trimmedDesc = catDescription.trim();
    if (trimmedName.length < 2 || trimmedDesc.length < 5) return;

    const payload: AdminCreateCategoryInput = {
      name: trimmedName,
      description: trimmedDesc,
      icon: catIcon || "BookOpen",
      parentId: catParentId.trim() || null,
      displayOrder: Math.max(0, Number(catOrder) || 0),
      isActive: catActive,
    };

    if (editingCategoryId && onUpdateCategory) {
      await onUpdateCategory(editingCategoryId, payload);
      resetCategoryForm();
      return;
    }

    await onCreateCategory(payload);
    resetCategoryForm();
  };

  const openDeleteCategoryModal = (cat: CategoryDto) => {
    setDeleteTarget(cat);
    const firstActive = categories.find((c) => c.id !== cat.id && c.isActive);
    setReassignTargetId(firstActive?.id ?? "");
  };

  const SelectedFormIcon = CATEGORY_ICON_COMPONENTS[catIcon] ?? BookOpen;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={subTab === "catalog" ? "primary" : "outline"}
            onClick={() => setSubTab("catalog")}
          >
            Course Catalog ({courses.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={subTab === "categories" ? "primary" : "outline"}
            onClick={() => setSubTab("categories")}
          >
            <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
            Course Categories ({categories.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={subTab === "reports" ? "primary" : "outline"}
            onClick={() => setSubTab("reports")}
          >
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Reports ({openCourseReports + openCommunityReports} open)
          </Button>
        </div>

        <LinkButton to="/admin/courses/new" variant="primary" size="sm">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Create Course
        </LinkButton>
      </div>

      {subTab === "catalog" ? (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[200px] flex-1">
                <Input
                  label="Search Courses"
                  value={search}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Title, slug, tag..."
                />
              </div>
              <div className="w-44">
                <Select
                  label="Status"
                  value={statusFilter}
                  onChange={(e) => onStatusFilterChange(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  {(
                    [
                      "pending_review",
                      "published",
                      "draft",
                      "rejected",
                      "suspended",
                      "archived",
                    ] as CourseStatus[]
                  ).map((st) => (
                    <option key={st} value={st}>
                      {st.replace("_", " ")}
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={busy}
                onClick={onFilterSubmit}
              >
                Apply Filter
              </Button>
            </div>

            {statusFilter === "pending_review" ||
            courses.some((c) => c.status === "pending_review") ? (
              <Input
                label="Moderation Note (used when rejecting or suspending)"
                value={moderationNotes}
                onChange={(e) => setModerationNotes(e.target.value)}
                placeholder="Optional editorial feedback for instructor..."
              />
            ) : null}

            <div className="space-y-2.5">
              {courses.length === 0 ? (
                <p className="py-6 text-center text-xs text-text-secondary">
                  No courses match the active filters.
                </p>
              ) : (
                courses.map((course) => (
                  <div
                    key={course.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm text-text-main">{course.title}</strong>
                        <Badge tone={course.status === "published" ? "teal" : "neutral"}>
                          {course.status.replace("_", " ")}
                        </Badge>
                        {course.categoryName ? (
                          <Badge tone="violet">{course.categoryName}</Badge>
                        ) : null}
                        <Badge tone="neutral">{formatCourseLevel(course.level)}</Badge>
                        <Badge tone="blue">{formatCoursePrice(course)}</Badge>
                      </div>
                      <p className="text-[11px] text-text-secondary">
                        {course.totalLessons} lessons • {course.enrollmentCount} enrolled • By{" "}
                        {course.instructor?.displayName ?? "Instructor"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => onPreviewCourse(course.id)}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview
                      </Button>
                      <LinkButton
                        to={`/admin/courses/${course.id}/edit`}
                        variant="outline"
                        size="sm"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </LinkButton>
                      {onAssignCourseCategory && categories.length > 0 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => {
                            setCourseAssignTarget(course);
                            setSelectedCourseCatId(course.categoryId || categories[0]?.id || "");
                          }}
                        >
                          <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                          Category
                        </Button>
                      ) : null}

                      {course.status === "pending_review" ? (
                        <>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={busy}
                            onClick={() => onModerateCourse(course.id, "publish", moderationNotes)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Approve
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => onModerateCourse(course.id, "reject", moderationNotes)}
                          >
                            <XCircle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                            Reject
                          </Button>
                        </>
                      ) : course.status === "published" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => onCourseAction(course, "unpublish")}
                        >
                          Unpublish
                        </Button>
                      ) : course.status === "archived" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => onCourseAction(course, "restore")}
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          Restore
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={busy}
                          onClick={() => onCourseAction(course, "publish")}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Publish
                        </Button>
                      )}

                      {course.status !== "archived" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => onCourseAction(course, "archive")}
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          Archive
                        </Button>
                      ) : null}

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy || course.enrollmentCount > 0}
                        title={
                          course.enrollmentCount > 0
                            ? "Courses with enrolled learners cannot be deleted; archive instead."
                            : "Delete course permanently"
                        }
                        onClick={() => onCourseAction(course, "delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {subTab === "categories" ? (
        <div className="space-y-4">
          {/* Create / Edit Category Form */}
          <Card>
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-text-main">
                    {editingCategoryId ? "Edit Course Category" : "Course Categories Management"}
                  </h3>
                  <p className="text-xs text-text-secondary">
                    Create, organize subcategories, assign icons, and manage catalog visibility.
                  </p>
                </div>
                {editingCategoryId ? (
                  <Button type="button" variant="ghost" size="sm" onClick={resetCategoryForm}>
                    Cancel Edit
                  </Button>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Input
                  label="Category Name"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="e.g. Cloud Engineering"
                />

                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <Select
                        label="Category Icon"
                        value={catIcon}
                        onChange={(e) => setCatIcon(e.target.value)}
                      >
                        {CATEGORY_ICON_OPTIONS.map((iconName) => (
                          <option key={iconName} value={iconName}>
                            {iconName}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div
                      className="mt-6 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface-bg text-brand-primary"
                      aria-hidden="true"
                    >
                      <SelectedFormIcon className="h-4 w-4" />
                    </div>
                  </div>
                </div>

                <Select
                  label="Parent Category (Optional Subcategory)"
                  value={catParentId}
                  onChange={(e) => setCatParentId(e.target.value)}
                >
                  <option value="">None (Top-Level Category)</option>
                  {topLevelCategories.map((parent) => (
                    <option key={parent.id} value={parent.id}>
                      {parent.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-3">
                  <Textarea
                    label="Category Description"
                    required
                    rows={2}
                    value={catDescription}
                    onChange={(e) => setCatDescription(e.target.value)}
                    placeholder="Concise summary of skills and courses in this category..."
                  />
                </div>
                <Input
                  label="Display Order"
                  type="number"
                  min={0}
                  value={catOrder}
                  onChange={(e) => setCatOrder(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-text-main">
                  <input
                    type="checkbox"
                    checked={catActive}
                    onChange={(e) => setCatActive(e.target.checked)}
                    className="h-4 w-4 rounded border-border-subtle text-brand-primary"
                  />
                  Active in teacher studio &amp; public catalog
                </label>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={busy || catName.trim().length < 2 || catDescription.trim().length < 5}
                  onClick={() => void handleSaveCategoryForm()}
                >
                  {editingCategoryId ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Save Category Changes
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Create Category
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Search & Filter + Category List */}
          <Card>
            <CardContent className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-end gap-3">
                <div className="relative min-w-[200px] flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-9 h-3.5 w-3.5 text-text-secondary"
                    aria-hidden="true"
                  />
                  <Input
                    label="Search Categories"
                    value={catSearch}
                    onChange={(e) => setCatSearch(e.target.value)}
                    placeholder="Search name, slug, or description..."
                    className="pl-8"
                  />
                </div>
                <div className="w-48">
                  <Select
                    label="Filter Categories"
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value as CategoryStatusFilter)}
                  >
                    <option value="all">All ({categories.length})</option>
                    <option value="active">
                      Active ({categories.filter((c) => c.isActive).length})
                    </option>
                    <option value="hidden">
                      Hidden ({categories.filter((c) => !c.isActive).length})
                    </option>
                    <option value="top_level">
                      Top-Level ({categories.filter((c) => !c.parentId).length})
                    </option>
                    <option value="subcategories">
                      Subcategories ({categories.filter((c) => Boolean(c.parentId)).length})
                    </option>
                  </Select>
                </div>
              </div>

              {filteredCategories.length === 0 ? (
                <p className="py-6 text-center text-xs text-text-secondary">
                  No categories match your current search or filter.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {filteredCategories.map((cat) => {
                    const IconComp = CATEGORY_ICON_COMPONENTS[cat.icon] ?? BookOpen;
                    const count = cat.courseCount ?? 0;
                    return (
                      <div
                        key={cat.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-surface-bg p-3.5 text-xs"
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-primary/10 text-brand-primary">
                            <IconComp className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold text-text-main">{cat.name}</p>
                              <Badge tone={cat.isActive ? "teal" : "neutral"}>
                                {cat.isActive ? "Active" : "Hidden"}
                              </Badge>
                              <Badge tone="blue">
                                {count} {count === 1 ? "course" : "courses"}
                              </Badge>
                            </div>
                            {cat.parentName ? (
                              <p className="text-[11px] font-medium text-brand-primary">
                                Subcategory of {cat.parentName}
                              </p>
                            ) : null}
                            <p className="line-clamp-2 text-[11px] text-text-secondary">
                              {cat.description}
                            </p>
                            <p className="text-[10px] text-text-secondary/80">
                              /{cat.slug} • Order {cat.displayOrder}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-border-subtle pt-2.5">
                          {onUpdateCategory ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => startEditingCategory(cat)}
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => void onToggleCategory(cat)}
                          >
                            {cat.isActive ? "Deactivate" : "Activate"}
                          </Button>
                          {onDeleteCategory ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              aria-label={`Delete ${cat.name}`}
                              onClick={() => openDeleteCategoryModal(cat)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {subTab === "reports" ? (
        <Card>
          <CardContent className="space-y-4 p-4 text-xs">
            <Input
              label="Resolution Note"
              value={reportNotes}
              onChange={(e) => setReportNotes(e.target.value)}
              placeholder="Moderator resolution summary..."
            />

            <div>
              <h3 className="mb-2 text-sm font-bold text-text-main">
                Course Quality Reports ({courseReports.length})
              </h3>
              {courseReports.length === 0 ? (
                <p className="text-text-secondary">No course reports filed.</p>
              ) : (
                <div className="space-y-2">
                  {courseReports.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3"
                    >
                      <div>
                        <p className="font-bold text-text-main">
                          {r.courseTitle ?? r.courseId} ·{" "}
                          <Badge tone={r.status === "open" ? "amber" : "teal"}>{r.status}</Badge>
                        </p>
                        <p className="text-text-secondary">{r.details}</p>
                      </div>
                      {r.status === "open" ? (
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            onClick={() => onResolveCourseReport(r.id, "resolved", reportNotes)}
                          >
                            Resolve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => onResolveCourseReport(r.id, "dismissed", reportNotes)}
                          >
                            Dismiss
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-bold text-text-main">
                Community Discussion Reports ({communityReports.length})
              </h3>
              {communityReports.length === 0 ? (
                <p className="text-text-secondary">No community reports filed.</p>
              ) : (
                <div className="space-y-2">
                  {communityReports.map((cr) => (
                    <div
                      key={cr.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border-subtle bg-surface-bg p-3"
                    >
                      <div>
                        <p className="font-bold text-text-main">
                          {cr.targetType} ({cr.reason}) ·{" "}
                          <Badge tone={cr.status === "open" ? "amber" : "teal"}>{cr.status}</Badge>
                        </p>
                        <p className="text-text-secondary">{cr.details}</p>
                      </div>
                      {cr.status === "open" ? (
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            disabled={busy}
                            onClick={() => onResolveCommunityReport(cr.id, "resolved", reportNotes)}
                          >
                            Resolve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              onResolveCommunityReport(cr.id, "dismissed", reportNotes)
                            }
                          >
                            Dismiss
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Safe Category Deletion & Course Reassignment Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget ? `Delete Category: ${deleteTarget.name}` : "Delete Category"}
        description="Safely delete this category or reassign all assigned courses to another active category."
      >
        {deleteTarget ? (
          <div className="space-y-4">
            {(deleteTarget.courseCount ?? 0) > 0 ? (
              <>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                  <strong>{deleteTarget.courseCount}</strong> course(s) currently belong to{" "}
                  <strong>{deleteTarget.name}</strong>. Select an active replacement category to
                  safely move those courses before deleting this category.
                </div>
                {activeReplacementCategories.length > 0 ? (
                  <Select
                    label="Reassign Courses To"
                    value={reassignTargetId}
                    onChange={(e) => setReassignTargetId(e.target.value)}
                  >
                    {activeReplacementCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <p className="text-xs text-rose-600">
                    Activate or create another category first before deleting this one.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-text-secondary">
                No courses are assigned to <strong>{deleteTarget.name}</strong>. Deleting it will
                permanently remove it from the catalog.
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={
                  busy ||
                  !onDeleteCategory ||
                  ((deleteTarget.courseCount ?? 0) > 0 && !reassignTargetId)
                }
                onClick={async () => {
                  if (!onDeleteCategory) return;
                  await onDeleteCategory(
                    deleteTarget.id,
                    (deleteTarget.courseCount ?? 0) > 0 ? reassignTargetId : undefined,
                  );
                  setDeleteTarget(null);
                }}
              >
                {(deleteTarget.courseCount ?? 0) > 0
                  ? "Reassign Courses & Delete"
                  : "Confirm Delete"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Course Category Reassignment Modal */}
      <Modal
        open={Boolean(courseAssignTarget)}
        onClose={() => setCourseAssignTarget(null)}
        title="Assign Course Category"
        description={courseAssignTarget ? `Update category for "${courseAssignTarget.title}"` : ""}
      >
        {courseAssignTarget ? (
          <div className="space-y-4">
            <Select
              label="Target Category"
              value={selectedCourseCatId}
              onChange={(e) => setSelectedCourseCatId(e.target.value)}
            >
              {categories
                .filter((c) => c.isActive)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parentName ? `${c.parentName} → ${c.name}` : c.name}
                  </option>
                ))}
            </Select>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCourseAssignTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={busy || !selectedCourseCatId || !onAssignCourseCategory}
                onClick={async () => {
                  if (!onAssignCourseCategory) return;
                  await onAssignCourseCategory(courseAssignTarget.id, selectedCourseCatId);
                  setCourseAssignTarget(null);
                }}
              >
                Save Category
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
