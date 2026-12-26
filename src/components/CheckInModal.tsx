import React, { useState } from 'react';
import { AlertCircle, ClipboardCheck, X } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { ReservationItem } from '../types.ts';

interface CheckInModalProps {
  reservation: ReservationItem;
  onClose: () => void;
  onCheckedIn: () => Promise<void>;
}

const CHECKLIST_ITEMS = [
  'Optics & sensor inspected clean',
  'All kit accessories accounted for',
  'Batteries charged or packed safely',
  'Media cards cleared & formatted',
  'Case latches & foam intact',
];

export function CheckInModal({
  reservation,
  onClose,
  onCheckedIn,
}: CheckInModalProps) {
  const [conditionGrade, setConditionGrade] = useState('Excellent');
  const [checkedItems, setCheckedItems] = useState<string[]>([
    'Optics & sensor inspected clean',
    'All kit accessories accounted for',
  ]);
  const [notes, setNotes] = useState('');
  const [issueFlagged, setIssueFlagged] = useState(false);
  const [flagForMaintenance, setFlagForMaintenance] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const toggleCheck = (item: string) => {
    setCheckedItems((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) {
      setErrorMsg('Please log return condition notes before completing check-in.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/reservations/${reservation.id}/checkin`, {
        method: 'POST',
        body: JSON.stringify({
          conditionGrade,
          checklistSummary: checkedItems.join(' · '),
          notes: notes.trim(),
          issueFlagged: issueFlagged || flagForMaintenance || conditionGrade === 'Needs Service',
          flagForMaintenance: flagForMaintenance || conditionGrade === 'Needs Service',
        }),
      });
      await onCheckedIn();
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to log check-in condition.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-modal-title"
    >
      <div className="bg-white border border-zinc-200 rounded-xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div>
            <h2 id="checkin-modal-title" className="text-lg font-semibold text-zinc-900">
              Check-In & Condition Inspection
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              <span className="font-mono font-medium text-zinc-700">{reservation.assetTag}</span>{' '}
              · {reservation.equipmentName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            aria-label="Close check-in dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="bg-stone-50 border border-zinc-200 rounded-lg p-3.5 text-xs text-zinc-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Project: <strong className="text-zinc-900">{reservation.projectTitle}</strong>
            </span>
            <span className="font-mono tabular-nums">
              {reservation.startDate} to {reservation.endDate}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-2">
              Returned Condition Grade
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {['Excellent', 'Good', 'Fair', 'Needs Service'].map((grade) => {
                const active = conditionGrade === grade;
                return (
                  <button
                    key={grade}
                    type="button"
                    onClick={() => {
                      setConditionGrade(grade);
                      if (grade === 'Needs Service') {
                        setIssueFlagged(true);
                        setFlagForMaintenance(true);
                      }
                    }}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    {grade}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-zinc-700 mb-2">
              Return Inspection Checklist
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CHECKLIST_ITEMS.map((item) => {
                const checked = checkedItems.includes(item);
                return (
                  <label
                    key={item}
                    className="flex items-center gap-2.5 p-2.5 rounded-lg border border-zinc-200 hover:bg-stone-50 cursor-pointer text-xs text-zinc-800"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCheck(item)}
                      className="rounded border-zinc-300 text-zinc-900 focus:ring-amber-600"
                    />
                    <span>{item}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="checkin-notes"
              className="block text-xs font-semibold text-zinc-700 mb-1.5"
            >
              Check-In Condition Notes
            </label>
            <textarea
              id="checkin-notes"
              rows={3}
              required
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Document lens glass status, battery cycles, any scuffs, missing cables, or maintenance needed..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2.5 text-xs text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={issueFlagged}
                onChange={(e) => setIssueFlagged(e.target.checked)}
                className="rounded border-zinc-300 text-amber-600 focus:ring-amber-600"
              />
              <span>Flag an equipment wear or accessory issue in the studio condition ledger</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={flagForMaintenance}
                onChange={(e) => {
                  setFlagForMaintenance(e.target.checked);
                  if (e.target.checked) setIssueFlagged(true);
                }}
                className="rounded border-zinc-300 text-red-600 focus:ring-red-600"
              />
              <span>Hold gear at Maintenance Bench (blocks new bookings until cleared)</span>
            </label>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300 transition-colors"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              {submitting ? 'Logging Return...' : 'Complete Check-In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
