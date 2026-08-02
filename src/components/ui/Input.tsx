'use client';

import { forwardRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils/cn';

const fieldBase =
  'w-full rounded border bg-[var(--bg-input)] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] ' +
  'border-[var(--border-default)] transition-colors ' +
  'focus:border-[var(--accent-border)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-border)] ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: ReactNode;
  rightSlot?: ReactNode;
  sizeVariant?: 'sm' | 'md' | 'lg';
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, leftIcon, rightSlot, className, id, sizeVariant = 'md', ...props },
  ref,
) {
  const inputId = id ?? props.name ?? label?.toLowerCase().replace(/\s+/g, '-');
  const heights = { sm: 'h-7 text-[12px]', md: 'h-8 text-[13px]', lg: 'h-10 text-sm' };

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]">
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
          className={cn(
            fieldBase,
            heights[sizeVariant],
            leftIcon ? 'pl-8' : 'pl-2.5',
            rightSlot ? 'pr-9' : 'pr-2.5',
            error && 'border-[var(--down)] focus:border-[var(--down)] focus:ring-[var(--down)]',
            className,
          )}
          {...props}
        />
        {rightSlot && (
          <span className="absolute right-1.5 top-1/2 -translate-y-1/2">{rightSlot}</span>
        )}
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="mt-1 text-[11px] text-[var(--down)]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1 text-[11px] text-[var(--text-tertiary)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
  options: { value: string; label: string; disabled?: boolean }[];
  sizeVariant?: 'sm' | 'md' | 'lg';
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, options, className, id, sizeVariant = 'md', ...props },
  ref,
) {
  const selectId = id ?? props.name ?? label?.toLowerCase().replace(/\s+/g, '-');
  const heights = { sm: 'h-7 text-[12px]', md: 'h-8 text-[13px]', lg: 'h-10 text-sm' };

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={selectId}
        className={cn(fieldBase, heights[sizeVariant], 'cursor-pointer px-2', className)}
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      {error ? (
        <p role="alert" className="mt-1 text-[11px] text-[var(--down)]">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">{hint}</p>
      ) : null}
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, className, id, ...props },
  ref,
) {
  const areaId = id ?? props.name;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={areaId} className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={areaId}
        className={cn(fieldBase, 'min-h-[72px] resize-y px-2.5 py-2 text-[13px]', className)}
        {...props}
      />
      {error ? (
        <p role="alert" className="mt-1 text-[11px] text-[var(--down)]">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">{hint}</p>
      ) : null}
    </div>
  );
});

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
}) {
  const toggleId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex items-start justify-between gap-4">
      {(label || description) && (
        <div className="min-w-0">
          {label && (
            <label htmlFor={toggleId} className="block cursor-pointer text-[12.5px] font-medium text-[var(--text-primary)]">
              {label}
            </label>
          )}
          {description && (
            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-tertiary)]">{description}</p>
          )}
        </div>
      )}
      <button
        id={toggleId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-[18px] w-8 shrink-0 rounded-full transition-colors disabled:opacity-40',
          checked ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]',
        )}
      >
        <span
          className={cn(
            'absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-transform duration-200',
            checked ? 'translate-x-[16px]' : 'translate-x-[2px]',
          )}
        />
      </button>
    </div>
  );
}

export function RangeSlider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
  format,
}: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-medium text-[var(--text-secondary)]">{label}</span>
        <span className="num text-[11px] text-[var(--accent)]">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 w-full cursor-pointer appearance-none rounded-full bg-[var(--border-strong)] accent-[var(--accent)]"
      />
    </div>
  );
}
