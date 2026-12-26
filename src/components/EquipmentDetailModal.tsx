import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ClipboardList,
  ExternalLink,
  Plus,
  ShoppingBag,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { getAffiliateTaggedUrl } from '../lib/urls.ts';
import type {
  AffiliateProgram,
  EquipmentDetail,
  EquipmentItem,
  PurchaseLink,
} from '../types.ts';
import { EquipmentImage } from './EquipmentImage.tsx';

interface EquipmentDetailModalProps {
  item: EquipmentItem;
  affiliatePrograms: AffiliateProgram[];
  onTrackAffiliateClick: (item: EquipmentItem, retailerName: string, rawUrl: string) => void;
  onClose: () => void;
  onAddToBag?: (item: EquipmentItem) => void;
  onReserve: (item: EquipmentItem) => void;
  onRefresh: () => Promise<void>;
}

export function EquipmentDetailModal({
  item,
  affiliatePrograms,
  onTrackAffiliateClick,
  onClose,
  onAddToBag,
  onReserve,
  onRefresh,
}: EquipmentDetailModalProps) {
  const [detail, setDetail] = useState<EquipmentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Standalone inspection form state
  const [showLogForm, setShowLogForm] = useState(false);
  const [grade, setGrade] = useState(item.conditionGrade);
  const [opStatus, setOpStatus] = useState(item.operationalStatus);
  const [notes, setNotes] = useState('');
  const [issueFlagged, setIssueFlagged] = useState(false);
  const [savingLog, setSavingLog] = useState(false);

  // Editable purchase links state
  const [editingLinks, setEditingLinks] = useState(false);
  const [draftPurchaseLink, setDraftPurchaseLink] = useState(item.purchaseLink || '');
  const [draftLinks, setDraftLinks] = useState<PurchaseLink[]>(item.purchaseLinks || []);
  const [savingLinks, setSavingLinks] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiFetch<{ equipment: EquipmentDetail }>(
        `/api/equipment/${item.id}`
      );
      setDetail(data.equipment);
      setGrade(data.equipment.conditionGrade);
      setOpStatus(data.equipment.operationalStatus);
      setDraftPurchaseLink(data.equipment.purchaseLink || '');
      setDraftLinks(data.equipment.purchaseLinks || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load kit details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [item.id]);

  const handleSaveInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) return;
    setSavingLog(true);
    try {
      await apiFetch(`/api/equipment/${item.id}/inspections`, {
        method: 'POST',
        body: JSON.stringify({
          eventType: opStatus === 'maintenance' ? 'service' : 'inspection',
          conditionGrade: grade,
          checklistSummary: 'Bench inspection update',
          notes: notes.trim(),
          issueFlagged,
          operationalStatus: opStatus,
        }),
      });
      setNotes('');
      setShowLogForm(false);
      await loadDetail();
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save inspection log.');
    } finally {
      setSavingLog(false);
    }
  };

  const handleSavePurchaseLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLinks(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/equipment/${item.id}/purchase-links`, {
        method: 'PATCH',
        body: JSON.stringify({
          purchaseLink: draftPurchaseLink.trim(),
          purchaseLinks: draftLinks,
        }),
      });
      setEditingLinks(false);
      await loadDetail();
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save retailer links.');
    } finally {
      setSavingLinks(false);
    }
  };

  const current = detail || item;
  const rawPrimaryPurchaseUrl = current.purchaseLink || current.purchaseLinks?.[0]?.url || '';
  const primaryRetailerLabel =
    current.purchaseLinks?.find((l) => l.url === current.purchaseLink)?.retailer ||
    current.purchaseLinks?.[0]?.retailer ||
    'Amazon Prime';
  const safePrimaryPurchaseUrl = getAffiliateTaggedUrl(
    rawPrimaryPurchaseUrl,
    primaryRetailerLabel,
    affiliatePrograms
  );
  const manifestLines = current.kitContents
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
    >
      <div className="bg-white border border-zinc-200 rounded-xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono text-xs font-semibold text-zinc-900 shrink-0">
              {current.assetTag}
            </span>
            <span className="text-zinc-300" aria-hidden="true">
              /
            </span>
            <h2
              id="detail-modal-title"
              className="text-base font-semibold text-zinc-900 truncate"
            >
              {current.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors shrink-0"
            aria-label="Close detail dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            <div className="md:col-span-2 aspect-[4/3] rounded-lg overflow-hidden border border-zinc-200 bg-zinc-100">
              <EquipmentImage
                src={current.imageUrl}
                alt={current.name}
                category={current.category}
              />
            </div>

            <div className="md:col-span-3 space-y-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                <span className="uppercase tracking-wider">{current.brand}</span>
                <span aria-hidden="true">·</span>
                <span>{current.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">SKU: {current.assetTag}</span>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-2xl font-bold font-mono tabular-nums text-zinc-900">
                  ${current.replacementValue.toLocaleString()}
                </span>
                <span className="text-xs font-medium text-emerald-700">
                  {current.operationalStatus === 'available'
                    ? 'In Stock · Verified'
                    : current.operationalStatus}
                </span>
              </div>

              <p className="text-sm text-zinc-700 leading-relaxed">
                {current.description}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-zinc-100 text-xs">
                <div>
                  <span className="block text-zinc-500">Serial Number</span>
                  <span className="font-mono font-medium text-zinc-900 mt-0.5 block">
                    {current.serialNumber}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-500">Condition Grade</span>
                  <span className="font-medium text-zinc-900 mt-0.5 block">
                    {current.conditionGrade}
                  </span>
                </div>
                <div>
                  <span className="block text-zinc-500">Studio Shelf</span>
                  <span className="font-medium text-zinc-900 mt-0.5 block">
                    {current.locationBay}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                {onAddToBag && (
                  <button
                    type="button"
                    onClick={() => onAddToBag(item)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Add to Bag
                  </button>
                )}
                {safePrimaryPurchaseUrl && (
                  <a
                    href={safePrimaryPurchaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      onTrackAffiliateClick(item, primaryRetailerLabel, rawPrimaryPurchaseUrl)
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-amber-600/35 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    View on Amazon / Buy
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReserve(item);
                  }}
                  disabled={current.operationalStatus !== 'available'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Reserve Dates
                </button>
                <button
                  type="button"
                  onClick={() => setShowLogForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 transition-colors"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  {showLogForm ? 'Hide Inspection' : 'Log Condition'}
                </button>
              </div>
            </div>
          </div>

          {showLogForm && (
            <form
              onSubmit={handleSaveInspection}
              className="bg-stone-50 border border-zinc-200 rounded-xl p-4 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-zinc-900">
                  Update Condition & Operational Status
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Condition Grade
                  </label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900"
                  >
                    <option value="Excellent">Excellent</option>
                    <option value="Good">Good</option>
                    <option value="Fair">Fair</option>
                    <option value="Needs Service">Needs Service</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Vault Status
                  </label>
                  <select
                    value={opStatus}
                    onChange={(e) => setOpStatus(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900"
                  >
                    <option value="available">Available for Booking</option>
                    <option value="maintenance">Maintenance Bench</option>
                    <option value="retired">Retired</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Inspection or Service Notes
                </label>
                <textarea
                  rows={2}
                  required
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe bench check, firmware version, calibration, or repair completed..."
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={issueFlagged}
                    onChange={(e) => setIssueFlagged(e.target.checked)}
                    className="rounded border-zinc-300"
                  />
                  <span>Flag as open maintenance issue</span>
                </label>
                <button
                  type="submit"
                  disabled={savingLog}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300"
                >
                  {savingLog ? 'Saving...' : 'Save Condition Entry'}
                </button>
              </div>
            </form>
          )}

          <div className="border-t border-zinc-200 pt-5">
            <h3 className="text-sm font-semibold text-zinc-900 mb-3">
              Included Kit Manifest ({manifestLines.length} items)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {manifestLines.map((line) => (
                <div
                  key={line}
                  className="flex items-center gap-2 text-xs text-zinc-700 py-1"
                >
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-zinc-200 pt-5 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  Where to Buy & Replacement Sources
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Amazon Prime and authorized pro photo/cinema retailers for replacements or extra units
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLinks((v) => !v)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0"
              >
                {editingLinks ? 'Cancel Edit' : 'Edit Links'}
              </button>
            </div>

            {editingLinks ? (
              <form
                onSubmit={handleSavePurchaseLinks}
                className="bg-stone-50 border border-zinc-200 rounded-xl p-4 space-y-3"
              >
                <div>
                  <label
                    htmlFor="detail-purchase-link"
                    className="block text-xs font-semibold text-zinc-700 mb-1"
                  >
                    Purchase Link (Primary Amazon / Product URL)
                  </label>
                  <input
                    id="detail-purchase-link"
                    type="url"
                    value={draftPurchaseLink}
                    onChange={(e) => setDraftPurchaseLink(e.target.value)}
                    placeholder="https://www.amazon.com/dp/..."
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg"
                  />
                </div>

                <div className="pt-1 border-t border-zinc-200 space-y-2">
                  <span className="block text-xs font-semibold text-zinc-700">
                    Additional Retailer Links
                  </span>
                  {draftLinks.map((link, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      required
                      value={link.retailer}
                      onChange={(e) => {
                        const next = [...draftLinks];
                        next[idx] = { ...next[idx], retailer: e.target.value };
                        setDraftLinks(next);
                      }}
                      placeholder="Retailer (e.g. Amazon Prime)"
                      className="sm:col-span-4 px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                    />
                    <input
                      type="url"
                      required
                      value={link.url}
                      onChange={(e) => {
                        const next = [...draftLinks];
                        next[idx] = { ...next[idx], url: e.target.value };
                        setDraftLinks(next);
                      }}
                      placeholder="https://..."
                      className="sm:col-span-7 px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftLinks((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove link"
                      className="sm:col-span-1 p-2 text-zinc-500 hover:text-red-700 justify-self-end"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftLinks((prev) => [
                        ...prev,
                        { retailer: '', url: 'https://', primeEligible: false },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Retailer Link
                  </button>
                  <button
                    type="submit"
                    disabled={savingLinks}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300"
                  >
                    {savingLinks ? 'Saving...' : 'Save Links'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(current.purchaseLinks || []).map((link, idx) => {
                  const safeUrl = getAffiliateTaggedUrl(
                    link.url,
                    link.retailer,
                    affiliatePrograms
                  );
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={`${link.retailer}-${idx}`}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onTrackAffiliateClick(item, link.retailer, link.url)}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-zinc-200 bg-white hover:border-zinc-300 hover:bg-stone-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-900 truncate">
                          {link.retailer}
                        </div>
                        <div className="text-xs text-zinc-500 truncate">
                          {link.primeEligible ? 'Prime Shipping Eligible' : 'Authorized Retailer'}
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {errorMsg && (
            <p className="text-xs text-red-700">{errorMsg}</p>
          )}

          {loading ? (
            <div className="py-6 text-xs text-zinc-500">Loading schedule and condition ledger...</div>
          ) : detail ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-zinc-200 pt-5">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 mb-3">
                  Reservation Schedule
                </h3>
                {detail.reservations.length === 0 ? (
                  <p className="text-xs text-zinc-500">No reservations recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg">
                    {detail.reservations.map((r) => (
                      <li key={r.id} className="p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-zinc-900 truncate">
                            {r.projectTitle}
                          </span>
                          <span className="font-mono text-zinc-600 shrink-0 capitalize">
                            {r.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-zinc-500">
                          <span className="font-mono tabular-nums">
                            {r.startDate} to {r.endDate}
                          </span>
                          <span>{r.memberName}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-zinc-900 mb-3 flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4 text-zinc-500" />
                  Condition & Check-In History
                </h3>
                {detail.conditionLogs.length === 0 ? (
                  <p className="text-xs text-zinc-500">No condition inspections logged yet.</p>
                ) : (
                  <ul className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg">
                    {detail.conditionLogs.map((log) => (
                      <li key={log.id} className="p-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-zinc-900 capitalize">
                            {log.eventType.replace('_', ' ')} · {log.conditionGrade}
                          </span>
                          <span className="font-mono text-zinc-500">
                            {new Date(log.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-zinc-700 leading-relaxed">{log.notes}</p>
                        <div className="text-zinc-500">
                          Logged by {log.loggedByName}
                          {log.issueFlagged ? ' · Issue Flagged' : ''}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
