'use client';

/**
 * The workhorse table of the terminal.
 *
 * Handles sorting, row selection, sticky headers, sticky first column on
 * mobile, per-cell formatting, empty/loading states and CSV export from a
 * single column definition — so a screener, a watchlist and a holdings table
 * all behave identically without duplicated code.
 */

import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { TableSkeleton } from './Skeleton';
import { useUiStore } from '@/lib/store/ui';

export interface Column<T> {
  key: string;
  header: ReactNode;
  /** Accessor used for sorting and CSV export. */
  accessor?: (row: T) => string | number | null | undefined;
  /** Custom cell renderer. Falls back to `accessor`. */
  cell?: (row: T, index: number) => ReactNode;
  align?: 'left' | 'right' | 'center';
  width?: string;
  sortable?: boolean;
  className?: string;
  headerClassName?: string;
  /** Hide below the given breakpoint. */
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl';
  sticky?: boolean;
}

export interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  rowKey: (row: T, index: number) => string;
  onRowClick?: (row: T, index: number) => void;
  loading?: boolean;
  emptyState?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  /** Disable internal sorting when the parent sorts server-side. */
  externalSort?: boolean;
  onSortChange?: (key: string, dir: 'asc' | 'desc') => void;
  selectable?: boolean;
  selected?: Set<string>;
  onSelectionChange?: (next: Set<string>) => void;
  maxHeight?: string;
  dense?: boolean;
  rowClassName?: (row: T, index: number) => string | undefined;
  stickyHeader?: boolean;
  footer?: ReactNode;
}

const HIDE_CLASSES: Record<NonNullable<Column<unknown>['hideBelow']>, string> = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
};

export function DataTable<T>({
  data,
  columns,
  rowKey,
  onRowClick,
  loading,
  emptyState,
  emptyTitle = 'No results',
  emptyDescription = 'Adjust your filters to see more instruments.',
  className,
  defaultSort,
  externalSort,
  onSortChange,
  selectable,
  selected,
  onSelectionChange,
  maxHeight,
  dense,
  rowClassName,
  stickyHeader = true,
  footer,
}: DataTableProps<T>) {
  const compact = useUiStore((s) => s.compactTables);
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(defaultSort ?? null);

  const sorted = useMemo(() => {
    if (externalSort || !sort) return data;
    const column = columns.find((c) => c.key === sort.key);
    if (!column?.accessor) return data;
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...data].sort((a, b) => {
      const av = column.accessor!(a);
      const bv = column.accessor!(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [data, sort, columns, externalSort]);

  function handleSort(key: string) {
    const next: { key: string; dir: 'asc' | 'desc' } =
      sort?.key === key ? { key, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' };
    setSort(next);
    onSortChange?.(next.key, next.dir);
  }

  function toggleRow(id: string) {
    if (!onSelectionChange) return;
    const next = new Set(selected ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  }

  function toggleAll() {
    if (!onSelectionChange) return;
    const allIds = sorted.map((row, i) => rowKey(row, i));
    const allSelected = allIds.every((id) => selected?.has(id));
    onSelectionChange(allSelected ? new Set() : new Set(allIds));
  }

  if (loading) return <TableSkeleton rows={8} cols={Math.min(columns.length, 7)} />;

  if (!sorted.length) {
    return (
      emptyState ?? (
        <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
          <Inbox className="h-7 w-7 text-[var(--text-tertiary)]" aria-hidden />
          <p className="text-[13px] font-semibold text-[var(--text-secondary)]">{emptyTitle}</p>
          <p className="max-w-xs text-[11.5px] text-[var(--text-tertiary)]">{emptyDescription}</p>
        </div>
      )
    );
  }

  const rowPad = dense || compact ? 'py-[3px]' : 'py-[5.5px]';
  const allSelected =
    selectable && sorted.length > 0 && sorted.every((row, i) => selected?.has(rowKey(row, i)));

  return (
    <div
      className={cn('relative w-full overflow-auto', className)}
      style={maxHeight ? { maxHeight } : undefined}
    >
      <table className="w-full border-collapse text-[12px]">
        <thead
          className={cn(
            'bg-[var(--bg-panel-2)]',
            stickyHeader && 'sticky top-0 z-10',
          )}
        >
          <tr className="border-b border-[var(--border-default)]">
            {selectable && (
              <th className="w-8 px-2 py-1.5">
                <input
                  type="checkbox"
                  aria-label="Select all rows"
                  checked={allSelected}
                  onChange={toggleAll}
                  className="h-3 w-3 cursor-pointer accent-[var(--accent)]"
                />
              </th>
            )}
            {columns.map((col) => {
              const isSorted = sort?.key === col.key;
              return (
                <th
                  key={col.key}
                  scope="col"
                  style={col.width ? { width: col.width } : undefined}
                  className={cn(
                    'label-xs px-2 py-1.5 font-semibold',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center',
                    !col.align && 'text-left',
                    col.hideBelow && HIDE_CLASSES[col.hideBelow],
                    col.sticky && 'sticky left-0 z-[11] bg-[var(--bg-panel-2)]',
                    col.headerClassName,
                  )}
                  aria-sort={isSorted ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                >
                  {col.sortable !== false && col.accessor ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className={cn(
                        'inline-flex items-center gap-1 transition-colors hover:text-[var(--text-primary)]',
                        isSorted && 'text-[var(--accent)]',
                        col.align === 'right' && 'flex-row-reverse',
                      )}
                    >
                      {col.header}
                      {isSorted ? (
                        sort!.dir === 'asc' ? (
                          <ArrowUp className="h-2.5 w-2.5" aria-hidden />
                        ) : (
                          <ArrowDown className="h-2.5 w-2.5" aria-hidden />
                        )
                      ) : (
                        <ChevronsUpDown className="h-2.5 w-2.5 opacity-35" aria-hidden />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, index) => {
            const id = rowKey(row, index);
            const isSelected = selected?.has(id);
            return (
              <tr
                key={id}
                onClick={() => onRowClick?.(row, index)}
                className={cn(
                  'border-b border-[var(--border-subtle)] transition-colors',
                  onRowClick && 'cursor-pointer',
                  'hover:bg-[var(--bg-hover)]',
                  isSelected && 'bg-[var(--accent-soft)]',
                  rowClassName?.(row, index),
                )}
              >
                {selectable && (
                  <td className="px-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Select row ${id}`}
                      checked={Boolean(isSelected)}
                      onChange={() => toggleRow(id)}
                      className="h-3 w-3 cursor-pointer accent-[var(--accent)]"
                    />
                  </td>
                )}
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-2',
                      rowPad,
                      col.align === 'right' && 'text-right',
                      col.align === 'center' && 'text-center',
                      col.hideBelow && HIDE_CLASSES[col.hideBelow],
                      col.sticky && 'sticky left-0 z-[1] bg-[var(--bg-panel)]',
                      col.className,
                    )}
                  >
                    {col.cell
                      ? col.cell(row, index)
                      : col.accessor
                        ? String(col.accessor(row) ?? '—')
                        : null}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        {footer && (
          <tfoot className="sticky bottom-0 bg-[var(--bg-panel-2)]">
            <tr className="border-t border-[var(--border-default)]">
              <td colSpan={columns.length + (selectable ? 1 : 0)} className="px-2 py-1.5">
                {footer}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
