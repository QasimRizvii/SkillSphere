import { useId, useMemo, useState } from "react";
import type { CategoryDto } from "@skillsphere/shared-types";
import { RefreshCw, Search } from "lucide-react";
import { cn } from "@/utils/cn";

interface SearchableCategorySelectProps {
  categories: CategoryDto[];
  value: string;
  onChange: (categoryId: string) => void;
  disabled?: boolean;
  isLoading?: boolean;
  loadError?: string | null;
  onRetry?: () => void;
  required?: boolean;
  label?: string;
}

export function SearchableCategorySelect({
  categories,
  value,
  onChange,
  disabled = false,
  isLoading = false,
  loadError = null,
  onRetry,
  required = true,
  label = "Category",
}: SearchableCategorySelectProps) {
  const searchInputId = useId();
  const selectId = useId();
  const [filterText, setFilterText] = useState("");

  const orderedOptions = useMemo(() => {
    const parents = categories.filter((c) => !c.parentId);
    const childrenByParent = new Map<string, CategoryDto[]>();
    for (const c of categories) {
      if (c.parentId) {
        const list = childrenByParent.get(c.parentId) ?? [];
        list.push(c);
        childrenByParent.set(c.parentId, list);
      }
    }

    const result: Array<CategoryDto & { displayLabel: string }> = [];
    const seen = new Set<string>();
    for (const parent of parents) {
      seen.add(parent.id);
      result.push({
        ...parent,
        displayLabel: parent.isActive ? parent.name : `${parent.name} (Inactive)`,
      });
      const kids = childrenByParent.get(parent.id) ?? [];
      for (const kid of kids) {
        seen.add(kid.id);
        result.push({
          ...kid,
          displayLabel: `${parent.name} → ${kid.name}${kid.isActive ? "" : " (Inactive)"}`,
        });
      }
    }
    for (const leftover of categories) {
      if (!seen.has(leftover.id)) {
        result.push({
          ...leftover,
          displayLabel: leftover.parentName
            ? `${leftover.parentName} → ${leftover.name}${leftover.isActive ? "" : " (Inactive)"}`
            : `${leftover.name}${leftover.isActive ? "" : " (Inactive)"}`,
        });
      }
    }
    return result;
  }, [categories]);

  const filteredOptions = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return orderedOptions;
    const matches = orderedOptions.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        (cat.parentName ?? "").toLowerCase().includes(q),
    );
    // Keep currently selected category visible in <select> even while filtering
    if (value && !matches.some((m) => m.id === value)) {
      const current = orderedOptions.find((o) => o.id === value);
      if (current) return [current, ...matches];
    }
    return matches;
  }, [filterText, orderedOptions, value]);

  const selectedCategory = useMemo(
    () => orderedOptions.find((cat) => cat.id === value) ?? null,
    [orderedOptions, value],
  );

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={selectId} className="block text-sm font-medium text-text-main">
          {label}
          {required ? (
            <span className="ml-0.5 text-rose-600" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
        {categories.length > 0 ? (
          <span className="text-[11px] text-text-secondary">
            {filteredOptions.length} of {categories.length}
          </span>
        ) : null}
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-border-subtle bg-surface-bg px-3.5 py-2.5 text-xs text-text-secondary">
          Loading active course categories...
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <span>{loadError}</span>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 font-semibold text-rose-900 underline dark:text-rose-100"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Retry
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-1.5">
          {categories.length > 3 && !disabled ? (
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary"
                aria-hidden="true"
              />
              <input
                id={searchInputId}
                type="search"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                aria-label="Filter categories"
                placeholder="Search category..."
                className="h-9 w-full rounded-lg border border-border-subtle bg-surface-bg pl-8 pr-3 text-xs text-text-main placeholder:text-text-secondary/75 focus:border-brand-primary focus:bg-surface-card focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
              />
            </div>
          ) : null}

          <select
            id={selectId}
            aria-label={label}
            required={required}
            disabled={disabled || categories.length === 0}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={cn(
              "w-full rounded-xl border border-border-subtle bg-surface-bg px-3.5 py-2.5 text-sm text-text-main shadow-2xs transition focus:border-brand-primary focus:bg-surface-card focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:cursor-not-allowed disabled:opacity-60",
            )}
          >
            {categories.length === 0 ? (
              <option value="">No active categories</option>
            ) : !value ? (
              <option value="">Select a category...</option>
            ) : null}
            {filteredOptions.length === 0 && categories.length > 0 ? (
              <option value="" disabled>
                No categories match &ldquo;{filterText}&rdquo;
              </option>
            ) : (
              filteredOptions.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.displayLabel}
                </option>
              ))
            )}
          </select>

          {selectedCategory?.description ? (
            <p className="text-xs leading-relaxed text-text-secondary">
              {selectedCategory.description}
            </p>
          ) : categories.length === 0 ? (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              No active categories found. Ask a platform administrator to activate or seed course
              categories.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
