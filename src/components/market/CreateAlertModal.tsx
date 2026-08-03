'use client';

/**
 * Alert creation dialog.
 *
 * Shared by the asset detail page, watchlists and anywhere else an alert can be
 * raised, so the validation and defaulting behaviour stays identical.
 */

import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { formatPrice } from '@/lib/utils/format';

export function CreateAlertModal({
  open,
  onClose,
  symbol,
  price,
  currency,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  symbol: string;
  price: number;
  currency: string;
  onCreate: (input: {
    symbol: string;
    type: 'price_above' | 'price_below' | 'percent_move' | 'volume_above' | 'technical' | 'earnings';
    threshold: number;
    condition: string | null;
    note: string | null;
    repeat: boolean;
  }) => void;
}) {
  const [type, setType] = useState('price_above');
  const [threshold, setThreshold] = useState(String((price * 1.05).toFixed(2)));
  const [note, setNote] = useState('');
  const [repeat, setRepeat] = useState(false);

  useEffect(() => {
    if (!open) return;
    setThreshold(String((price * (type === 'price_below' ? 0.95 : 1.05)).toFixed(2)));
  }, [open, type, price]);

  function submit() {
    const value = Number(threshold);
    if (!Number.isFinite(value)) return;
    onCreate({
      symbol,
      type: type as 'price_above',
      threshold: value,
      condition: type === 'technical' ? 'rsi_overbought' : null,
      note: note.trim() || null,
      repeat,
    });
    onClose();
    setNote('');
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Create alert for ${symbol}`}
      description={`Current price ${formatPrice(price, currency)}. Alerts are evaluated against the live tape.`}
      size="sm"
      footer={
        <>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" variant="primary" onClick={submit} leftIcon={<Plus className="h-3 w-3" />}>
            Create alert
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Select
          label="Alert type"
          value={type}
          onChange={(e) => setType(e.target.value)}
          options={[
            { value: 'price_above', label: 'Price rises above' },
            { value: 'price_below', label: 'Price falls below' },
            { value: 'percent_move', label: 'Percentage move exceeds' },
            { value: 'volume_above', label: 'Volume exceeds' },
            { value: 'technical', label: 'Technical signal (RSI overbought)' },
            { value: 'earnings', label: 'Earnings announcement' },
          ]}
        />
        {type !== 'earnings' && type !== 'technical' && (
          <Input
            label={type === 'percent_move' ? 'Threshold (%)' : type === 'volume_above' ? 'Volume threshold' : `Price threshold (${currency})`}
            type="number"
            step="any"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            data-autofocus
          />
        )}
        <Input label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why does this level matter?" />
        <label className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-3 w-3 accent-[var(--accent)]" />
          Repeat alert (stays active after triggering)
        </label>
      </div>
    </Modal>
  );
}
