import React, { useMemo, useState } from 'react';
import { AlertCircle, Calendar, X } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api.ts';
import type { EquipmentItem } from '../types.ts';

interface ReserveModalProps {
  equipmentList: EquipmentItem[];
  initialEquipment: EquipmentItem | null;
  defaultStartDate: string;
  defaultEndDate: string;
  todayIso: string;
  onClose: () => void;
  onReserved: () => Promise<void>;
}

export function ReserveModal({
  equipmentList,
  initialEquipment,
  defaultStartDate,
  defaultEndDate,
  todayIso,
  onClose,
  onReserved,
}: ReserveModalProps) {
  const availableItems = useMemo(
    () => equipmentList.filter((e) => e.operationalStatus === 'available'),
    [equipmentList]
  );

  const [selectedId, setSelectedId] = useState<number>(
    initialEquipment?.id || availableItems[0]?.id || 0
  );
  const [pickerQuery, setPickerQuery] = useState('');
  const [startDate, setStartDate] = useState(defaultStartDate || todayIso);
  const [endDate, setEndDate] = useState(defaultEndDate || defaultStartDate || todayIso);
  const [projectTitle, setProjectTitle] = useState('');
  const [shootLocation, setShootLocation] = useState('Stage A — Cyclorama');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredPickerItems = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return equipmentList;
    return equipmentList.filter(
      (item) =>
        item.id === selectedId ||
        `${item.assetTag} ${item.name} ${item.brand} ${item.category}`
          .toLowerCase()
          .includes(q)
    );
  }, [equipmentList, pickerQuery, selectedId]);

  const selectedItem = useMemo(
    () => equipmentList.find((e) => e.id === selectedId) || null,
    [equipmentList, selectedId]
  );

  const localConflict = useMemo(() => {
    if (!selectedItem || !startDate || !endDate || startDate > endDate) return null;
    return selectedItem.activeBookings.find(
      (b) => b.startDate <= endDate && b.endDate >= startDate
    );
  }, [selectedItem, startDate, endDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) {
      setErrorMsg('Please select an equipment item.');
      return;
    }
    if (startDate > endDate) {
      setErrorMsg('Return date must be on or after the pickup date.');
      return;
    }
    if (!projectTitle.trim()) {
      setErrorMsg('Please enter a project or shoot title.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiFetch('/api/reservations', {
        method: 'POST',
        body: JSON.stringify({
          equipmentId: selectedId,
          projectTitle: projectTitle.trim(),
          shootLocation: shootLocation.trim(),
          startDate,
          endDate,
          checkoutNotes: checkoutNotes.trim(),
        }),
      });
      await onReserved();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to complete reservation. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reserve-modal-title"
    >
      <div className="bg-white border border-zinc-200 rounded-xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div>
            <h2 id="reserve-modal-title" className="text-lg font-semibold text-zinc-900">
              Reserve Studio Equipment
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Inclusive date-range lock verified against PostgreSQL schedule
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            aria-label="Close reservation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-2">
            <label
              htmlFor="reserve-gear-select"
              className="block text-xs font-semibold text-zinc-700"
            >
              Camera or Kit ({filteredPickerItems.length} matching)
            </label>
            <input
              type="text"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Filter equipment by asset tag, brand, or name..."
              aria-label="Filter equipment list"
              className="w-full px-3.5 py-2 text-xs bg-stone-50 border border-zinc-200 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
            <select
              id="reserve-gear-select"
              value={selectedId}
              onChange={(e) => {
                setSelectedId(Number(e.target.value));
                setErrorMsg(null);
              }}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600 focus:border-amber-600"
            >
              {filteredPickerItems.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                  disabled={item.operationalStatus !== 'available'}
                >
                  {item.assetTag} — {item.name}
                  {item.operationalStatus !== 'available'
                    ? ` (${item.operationalStatus})`
                    : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedItem && selectedItem.activeBookings.length > 0 && (
            <div className="bg-stone-50 border border-zinc-200 rounded-lg p-3.5 space-y-2">
              <div className="text-xs font-semibold text-zinc-700">
                Existing Commitments for {selectedItem.assetTag}
              </div>
              <ul className="space-y-1.5">
                {selectedItem.activeBookings.map((booking) => (
                  <li
                    key={booking.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600"
                  >
                    <span className="font-mono tabular-nums text-zinc-800">
                      {booking.startDate} to {booking.endDate}
                    </span>
                    <span className="truncate">
                      {booking.projectTitle} · {booking.memberName}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="reserve-start-date"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Pickup Date
              </label>
              <input
                id="reserve-start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setErrorMsg(null);
                }}
                required
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
            </div>

            <div>
              <label
                htmlFor="reserve-end-date"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Return Date
              </label>
              <input
                id="reserve-end-date"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setErrorMsg(null);
                }}
                required
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
            </div>
          </div>

          {localConflict && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Date Range Conflict Detected</p>
                <p className="mt-0.5">
                  Overlaps with <span className="font-medium">{localConflict.projectTitle}</span> (
                  <span className="font-mono tabular-nums">
                    {localConflict.startDate} to {localConflict.endDate}
                  </span>
                  , {localConflict.memberName}). Choose non-overlapping dates.
                </p>
              </div>
            </div>
          )}

          {errorMsg && !localConflict && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="reserve-project"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Project / Shoot Title
              </label>
              <input
                id="reserve-project"
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="e.g., Spring Lookbook Studio Day"
                required
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
            </div>

            <div>
              <label
                htmlFor="reserve-location"
                className="block text-xs font-semibold text-zinc-700 mb-1.5"
              >
                Shoot Location
              </label>
              <input
                id="reserve-location"
                type="text"
                value={shootLocation}
                onChange={(e) => setShootLocation(e.target.value)}
                placeholder="e.g., Stage B or On-Location"
                className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reserve-notes"
              className="block text-xs font-semibold text-zinc-700 mb-1.5"
            >
              Prep or Accessories Notes (Optional)
            </label>
            <textarea
              id="reserve-notes"
              rows={2}
              value={checkoutNotes}
              onChange={(e) => setCheckoutNotes(e.target.value)}
              placeholder="Battery requests, lens mount adapter, or pickup timing..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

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
              disabled={submitting || Boolean(localConflict)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" />
              {submitting ? 'Confirming...' : 'Confirm Reservation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
