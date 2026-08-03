'use client';

/**
 * The customisable terminal workspace.
 *
 * Widgets live on a 12-column grid. They can be reordered by drag or keyboard,
 * resized in column/row steps, removed, added from a catalogue, and the whole
 * arrangement can be saved as a named layout or reset to default.
 */

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { WidgetId, WidgetInstance } from '@/types/app';
import { useWorkspaceStore } from '@/lib/store/workspace';
import { useUiStore } from '@/lib/store/ui';
import { useAuthStore } from '@/lib/store/auth';
import { WIDGET_LIST, WIDGET_REGISTRY, WidgetIcon } from '@/components/widgets';
import { PageHeader } from '@/components/layout/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Dropdown } from '@/components/ui/Dropdown';
import { Badge } from '@/components/ui/Badge';
import { WidgetBoundary } from '@/components/layout/ErrorBoundary';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn } from '@/lib/utils/cn';

const ROW_UNIT = 44;

export default function DashboardPage() {
  const layouts = useWorkspaceStore((s) => s.layouts);
  const activeLayoutId = useWorkspaceStore((s) => s.activeLayoutId);
  const addWidget = useWorkspaceStore((s) => s.addWidget);
  const removeWidget = useWorkspaceStore((s) => s.removeWidget);
  const moveWidget = useWorkspaceStore((s) => s.moveWidget);
  const reorderWidgets = useWorkspaceStore((s) => s.reorderWidgets);
  const resizeWidget = useWorkspaceStore((s) => s.resizeWidget);
  const saveLayout = useWorkspaceStore((s) => s.saveLayout);
  const loadLayout = useWorkspaceStore((s) => s.loadLayout);
  const deleteLayout = useWorkspaceStore((s) => s.deleteLayout);
  const resetLayout = useWorkspaceStore((s) => s.resetLayout);
  const toast = useUiStore((s) => s.toast);
  const user = useAuthStore((s) => s.user);

  const [editMode, setEditMode] = useState(false);
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [layoutName, setLayoutName] = useState('');
  const [catalogueQuery, setCatalogueQuery] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);

  const layout = layouts.find((l) => l.id === activeLayoutId) ?? layouts[0];
  const widgets = useMemo(
    () => [...(layout?.widgets ?? [])].sort((a, b) => a.order - b.order),
    [layout],
  );

  const catalogue = useMemo(() => {
    const q = catalogueQuery.toLowerCase();
    return WIDGET_LIST.filter(
      (w) => !q || w.label.toLowerCase().includes(q) || w.description.toLowerCase().includes(q),
    );
  }, [catalogueQuery]);

  function handleAdd(id: WidgetId) {
    addWidget(id);
    toast({ title: `${WIDGET_REGISTRY[id].label} added`, variant: 'success' });
  }

  function handleSaveLayout() {
    const name = layoutName.trim();
    if (!name) return;
    saveLayout(name);
    setLayoutName('');
    setSaveOpen(false);
    toast({ title: 'Layout saved', description: `"${name}" is now your active workspace.`, variant: 'success' });
  }

  const greeting = (() => {
    const h = new Date().getUTCHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  })();

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title={`${greeting}, ${user?.fullName?.split(' ')[0] ?? 'Trader'}`}
        description="Your customisable market workspace. Drag to reorder, resize in place, and save named layouts."
        actions={
          <>
            <Dropdown
              label="Layouts"
              trigger={
                <span className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 text-[13px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)]">
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden />
                  {layout?.name ?? 'Layout'}
                </span>
              }
              items={[
                ...layouts.map((l) => ({
                  id: l.id,
                  label: l.name,
                  checked: l.id === activeLayoutId,
                  onSelect: () => loadLayout(l.id),
                })),
                {
                  id: 'save',
                  label: 'Save current as…',
                  icon: <Save className="h-3.5 w-3.5" />,
                  onSelect: () => setSaveOpen(true),
                  separatorBefore: true,
                },
                ...(layouts.length > 1 && layout && !layout.isDefault
                  ? [
                      {
                        id: 'delete',
                        label: `Delete "${layout.name}"`,
                        icon: <Trash2 className="h-3.5 w-3.5" />,
                        destructive: true,
                        onSelect: () => {
                          deleteLayout(layout.id);
                          toast({ title: 'Layout deleted', variant: 'info' });
                        },
                      },
                    ]
                  : []),
              ]}
            />
            <Button
              size="md"
              variant={editMode ? 'primary' : 'secondary'}
              onClick={() => setEditMode((v) => !v)}
              leftIcon={<GripVertical className="h-3.5 w-3.5" />}
            >
              {editMode ? 'Done' : 'Customise'}
            </Button>
            <Button size="md" variant="secondary" onClick={() => setCatalogueOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              Add widget
            </Button>
            <Button size="md" variant="ghost" onClick={() => setResetOpen(true)} leftIcon={<RotateCcw className="h-3.5 w-3.5" />}>
              Reset
            </Button>
          </>
        }
      />

      <div className="p-3 sm:p-4">
        {editMode && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 py-2 text-[11.5px] text-[var(--accent)]"
          >
            <GripVertical className="h-3.5 w-3.5" aria-hidden />
            <span className="font-semibold">Customise mode</span>
            <span className="text-[var(--text-secondary)]">
              Drag a widget onto another to reorder, use the arrows for keyboard reordering, or the
              resize controls to change span. Changes save automatically.
            </span>
          </motion.div>
        )}

        {!widgets.length ? (
          <EmptyState
            icon={<LayoutGrid className="h-5 w-5" />}
            title="Your workspace is empty"
            description="Add widgets to build a dashboard tailored to how you follow the market."
            action={
              <Button variant="primary" onClick={() => setCatalogueOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Add your first widget
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-6 xl:grid-cols-12">
            <AnimatePresence initial={false}>
              {widgets.map((w) => (
                <WidgetFrame
                  key={w.id}
                  instance={w}
                  editMode={editMode}
                  isDragging={dragId === w.id}
                  onDragStart={() => setDragId(w.id)}
                  onDragEnd={() => setDragId(null)}
                  onDrop={(targetId) => {
                    if (dragId && dragId !== targetId) reorderWidgets(dragId, targetId);
                    setDragId(null);
                  }}
                  onRemove={() => {
                    removeWidget(w.id);
                    toast({ title: 'Widget removed', variant: 'info' });
                  }}
                  onMove={(dir) => moveWidget(w.id, dir)}
                  onResize={(dw, dh) => resizeWidget(w.id, w.w + dw, w.h + dh)}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Widget catalogue */}
      <Modal
        open={catalogueOpen}
        onClose={() => setCatalogueOpen(false)}
        title="Add a widget"
        description="Every widget reads live terminal state. Add as many as you need — duplicates are allowed."
        size="xl"
      >
        <Input
          value={catalogueQuery}
          onChange={(e) => setCatalogueQuery(e.target.value)}
          placeholder="Search widgets…"
          leftIcon={<Search className="h-3.5 w-3.5" />}
          className="mb-3"
          data-autofocus
          aria-label="Search widgets"
        />
        <div className="grid max-h-[52vh] gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {catalogue.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => handleAdd(w.id)}
              className="group flex items-start gap-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel-2)] p-2.5 text-left transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border-default)] text-[var(--accent)]">
                <WidgetIcon name={w.icon} className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0">
                <span className="block text-[12.5px] font-semibold text-[var(--text-primary)]">{w.label}</span>
                <span className="block text-[10.5px] leading-snug text-[var(--text-tertiary)]">{w.description}</span>
              </span>
              <Plus className="ml-auto h-3.5 w-3.5 shrink-0 text-[var(--text-tertiary)] transition-colors group-hover:text-[var(--accent)]" aria-hidden />
            </button>
          ))}
        </div>
      </Modal>

      {/* Save layout */}
      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save workspace layout"
        description="Saved layouts let you switch between different views of the market instantly."
        size="sm"
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setSaveOpen(false)}>Cancel</Button>
            <Button size="sm" variant="primary" onClick={handleSaveLayout} disabled={!layoutName.trim()}>
              Save layout
            </Button>
          </>
        }
      >
        <Input
          label="Layout name"
          value={layoutName}
          onChange={(e) => setLayoutName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSaveLayout()}
          placeholder="e.g. Morning macro check"
          data-autofocus
        />
      </Modal>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetLayout();
          toast({ title: 'Dashboard reset', description: 'The default widget arrangement has been restored.', variant: 'success' });
        }}
        title="Reset dashboard?"
        description="This restores the default widget arrangement for the current layout. Other saved layouts are unaffected."
        confirmLabel="Reset dashboard"
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Widget frame                                 */
/* -------------------------------------------------------------------------- */

const COL_SPAN: Record<number, string> = {
  3: 'xl:col-span-3 md:col-span-3',
  4: 'xl:col-span-4 md:col-span-3',
  5: 'xl:col-span-5 md:col-span-3',
  6: 'xl:col-span-6 md:col-span-6',
  7: 'xl:col-span-7 md:col-span-6',
  8: 'xl:col-span-8 md:col-span-6',
  9: 'xl:col-span-9 md:col-span-6',
  10: 'xl:col-span-10 md:col-span-6',
  11: 'xl:col-span-11 md:col-span-6',
  12: 'xl:col-span-12 md:col-span-6',
};

function WidgetFrame({
  instance,
  editMode,
  isDragging,
  onDragStart,
  onDragEnd,
  onDrop,
  onRemove,
  onMove,
  onResize,
}: {
  instance: WidgetInstance;
  editMode: boolean;
  isDragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDrop: (targetId: string) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  onResize: (dw: number, dh: number) => void;
}) {
  const def = WIDGET_REGISTRY[instance.widget];
  const [dragOver, setDragOver] = useState(false);
  if (!def) return null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: isDragging ? 0.4 : 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={cn('col-span-1', COL_SPAN[Math.max(3, Math.min(12, instance.w))] ?? 'xl:col-span-4 md:col-span-3')}
      draggable={editMode}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={(e) => {
        if (!editMode) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        onDrop(instance.id);
      }}
    >
      <Panel
        className={cn(
          'h-full transition-shadow',
          editMode && 'ring-1 ring-[var(--accent-border)]',
          dragOver && 'ring-2 ring-[var(--accent)]',
        )}
        title={
          <span className="flex items-center gap-1.5">
            {editMode && <GripVertical className="h-3 w-3 cursor-grab text-[var(--text-tertiary)]" aria-hidden />}
            {def.label}
          </span>
        }
        icon={<WidgetIcon name={def.icon} className="h-3.5 w-3.5" />}
        actions={
          editMode ? (
            <div className="flex items-center gap-0.5">
              <Button size="icon-sm" variant="ghost" onClick={() => onMove(-1)} aria-label="Move widget earlier" title="Move earlier">
                <ChevronLeft className="h-3 w-3" aria-hidden />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => onMove(1)} aria-label="Move widget later" title="Move later">
                <ChevronRight className="h-3 w-3" aria-hidden />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => onResize(-1, 0)} aria-label="Narrower" title="Narrower">
                <Minimize2 className="h-3 w-3" aria-hidden />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => onResize(1, 0)} aria-label="Wider" title="Wider">
                <Maximize2 className="h-3 w-3" aria-hidden />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => onResize(0, 2)} aria-label="Taller" title="Taller">
                <span className="text-[11px] leading-none">↕</span>
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={onRemove} aria-label="Remove widget" title="Remove" className="text-[var(--down)]">
                <X className="h-3 w-3" aria-hidden />
              </Button>
            </div>
          ) : def.href ? (
            <Link href={def.href} className="text-[10px] font-semibold text-[var(--accent)] hover:underline">
              Open
            </Link>
          ) : (
            <Badge tone="outline" className="px-1 py-0 text-[8.5px]">Live</Badge>
          )
        }
        bodyClassName="p-2"
      >
        <div style={{ height: instance.h * ROW_UNIT }} className="min-h-0">
          <WidgetBoundary name={def.label}>{def.render()}</WidgetBoundary>
        </div>
      </Panel>
    </motion.div>
  );
}
