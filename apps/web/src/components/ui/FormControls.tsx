import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
} from "react";
import { cn } from "@/utils/cn";

const FIELD_BASE =
  "w-full rounded-lg border bg-surface-card px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-secondary/70 transition focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:cursor-not-allowed disabled:bg-surface-muted";

interface FieldWrapperProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

function FieldLabel({ id, label, required }: Pick<FieldWrapperProps, "id" | "label" | "required">) {
  return (
    <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-text-main">
      {label}
      {required ? (
        <span className="ml-1 text-brand-primary" aria-hidden="true">
          *
        </span>
      ) : null}
    </label>
  );
}

function FieldFeedback({ id, error, hint }: Pick<FieldWrapperProps, "id" | "error" | "hint">) {
  if (error) {
    return (
      <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={`${id}-hint`} className="mt-1.5 text-xs text-text-secondary">
        {hint}
      </p>
    );
  }
  return null;
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { id, label, error, hint, className, required, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div>
      <FieldLabel id={fieldId} label={label} required={required} />
      <input
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className={cn(
          FIELD_BASE,
          error ? "border-red-400 focus:border-red-500 focus:ring-red-200" : "border-border-subtle",
          className,
        )}
        {...props}
      />
      <FieldFeedback id={fieldId} error={error} hint={hint} />
    </div>
  );
});

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { id, label, error, hint, className, required, children, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div>
      <FieldLabel id={fieldId} label={label} required={required} />
      <select
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className={cn(
          FIELD_BASE,
          error ? "border-red-400 focus:border-red-500 focus:ring-red-200" : "border-border-subtle",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <FieldFeedback id={fieldId} error={error} hint={hint} />
    </div>
  );
});

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { id, label, error, hint, className, required, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  return (
    <div>
      <FieldLabel id={fieldId} label={label} required={required} />
      <textarea
        ref={ref}
        id={fieldId}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
        className={cn(
          FIELD_BASE,
          error ? "border-red-400 focus:border-red-500 focus:ring-red-200" : "border-border-subtle",
          className,
        )}
        {...props}
      />
      <FieldFeedback id={fieldId} error={error} hint={hint} />
    </div>
  );
});
