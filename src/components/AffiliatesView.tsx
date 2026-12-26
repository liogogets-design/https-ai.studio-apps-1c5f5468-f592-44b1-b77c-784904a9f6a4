import React, { useMemo, useState } from 'react';
import { Check, ExternalLink, Info } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { getSafeExternalUrl } from '../lib/urls.ts';
import type { AffiliateConversion, AffiliateProgram, ReservationItem } from '../types.ts';
import { QuarterlyTrendsSection } from './QuarterlyTrendsSection.tsx';
import { BusinessAccountSection } from './BusinessAccountSection.tsx';

interface AffiliatesViewProps {
  programs: AffiliateProgram[];
  conversions: AffiliateConversion[];
  reservations: ReservationItem[];
  todayIso: string;
  isAdmin: boolean;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

interface ProgramDraft {
  affiliateTag: string;
  paramName: string;
  ratePercent: string;
  enrollmentStatus: string;
  notes: string;
}

interface ConversionDraft {
  status: string;
  confirmedSaleAmountUsd: string;
  ratePercent: string;
  externalOrderRef: string;
}

function formatCentsUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatRatePercent(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

function formatStatusText(status: string): { label: string; className: string } {
  switch (status) {
    case 'active':
      return { label: 'Active', className: 'text-emerald-700' };
    case 'paused':
      return { label: 'Paused', className: 'text-zinc-500' };
    case 'pending_signup':
      return { label: 'Pending Signup', className: 'text-amber-700' };
    case 'confirmed_sale':
      return { label: 'Confirmed Sale', className: 'text-emerald-700' };
    case 'paid_out':
      return { label: 'Paid Out', className: 'text-zinc-900' };
    case 'voided':
      return { label: 'Voided', className: 'text-zinc-400' };
    default:
      return { label: 'Clicked', className: 'text-amber-700' };
  }
}

export function AffiliatesView({
  programs,
  conversions,
  reservations,
  todayIso,
  isAdmin,
  onRefresh,
  onToast,
}: AffiliatesViewProps) {
  const [programDrafts, setProgramDrafts] = useState<Record<number, ProgramDraft>>({});
  const [savingProgramId, setSavingProgramId] = useState<number | null>(null);
  const [programError, setProgramError] = useState<string | null>(null);

  const [editingConversionId, setEditingConversionId] = useState<number | null>(null);
  const [conversionDraft, setConversionDraft] = useState<ConversionDraft | null>(null);
  const [savingConversionId, setSavingConversionId] = useState<number | null>(null);
  const [conversionError, setConversionError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const summary = useMemo(() => {
    const totalClicks = conversions.length;
    const confirmedItems = conversions.filter(
      (c) => c.status === 'confirmed_sale' || c.status === 'paid_out'
    );
    const earnedCents = confirmedItems.reduce(
      (sum, c) => sum + (c.confirmedCommissionCents || 0),
      0
    );
    const paidOutCents = conversions
      .filter((c) => c.status === 'paid_out')
      .reduce((sum, c) => sum + (c.confirmedCommissionCents || 0), 0);

    return {
      totalClicks,
      confirmedCount: confirmedItems.length,
      earnedCents,
      paidOutCents,
    };
  }, [conversions]);

  const filteredConversions = useMemo(() => {
    if (statusFilter === 'all') return conversions;
    return conversions.filter((c) => c.status === statusFilter);
  }, [conversions, statusFilter]);

  const getProgramDraft = (program: AffiliateProgram): ProgramDraft => {
    return (
      programDrafts[program.id] ?? {
        affiliateTag: program.affiliateTag || '',
        paramName: program.paramName || 'tag',
        ratePercent: (program.commissionRateBps / 100).toFixed(2),
        enrollmentStatus: program.enrollmentStatus || 'pending_signup',
        notes: program.notes || '',
      }
    );
  };

  const updateProgramDraft = (program: AffiliateProgram, patch: Partial<ProgramDraft>) => {
    const base = getProgramDraft(program);
    setProgramDrafts((prev) => ({
      ...prev,
      [program.id]: { ...base, ...patch },
    }));
  };

  const handleSaveProgram = async (e: React.FormEvent, program: AffiliateProgram) => {
    e.preventDefault();
    setProgramError(null);
    const draft = getProgramDraft(program);
    const parsedRate = Number.parseFloat(draft.ratePercent);
    const bps = Number.isFinite(parsedRate) ? Math.round(parsedRate * 100) : 0;

    setSavingProgramId(program.id);
    try {
      await apiFetch(`/api/affiliates/programs/${program.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          affiliateTag: draft.affiliateTag.trim(),
          paramName: draft.paramName.trim(),
          commissionRateBps: bps,
          enrollmentStatus: draft.enrollmentStatus,
          notes: draft.notes.trim(),
        }),
      });
      await onRefresh();
      onToast(`Saved affiliate settings for ${program.retailerName}.`);
    } catch (err) {
      setProgramError(
        err instanceof Error ? err.message : 'Unable to save affiliate settings.'
      );
    } finally {
      setSavingProgramId(null);
    }
  };

  const beginEditConversion = (conv: AffiliateConversion) => {
    setConversionError(null);
    setEditingConversionId(conv.id);
    setConversionDraft({
      status: conv.status === 'clicked' ? 'confirmed_sale' : conv.status,
      confirmedSaleAmountUsd: String(
        conv.confirmedSaleAmountUsd ?? conv.productPriceUsd ?? 0
      ),
      ratePercent: (conv.commissionRateBps / 100).toFixed(2),
      externalOrderRef: conv.externalOrderRef || '',
    });
  };

  const handleSaveConversion = async (conv: AffiliateConversion) => {
    if (!conversionDraft) return;
    setConversionError(null);
    const saleAmount = Number.parseFloat(conversionDraft.confirmedSaleAmountUsd);
    const ratePercent = Number.parseFloat(conversionDraft.ratePercent);

    setSavingConversionId(conv.id);
    try {
      await apiFetch(`/api/affiliates/conversions/${conv.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: conversionDraft.status,
          confirmedSaleAmountUsd: Number.isFinite(saleAmount) ? saleAmount : 0,
          commissionRateBps: Number.isFinite(ratePercent)
            ? Math.round(ratePercent * 100)
            : conv.commissionRateBps,
          externalOrderRef: conversionDraft.externalOrderRef.trim(),
        }),
      });
      setEditingConversionId(null);
      setConversionDraft(null);
      await onRefresh();
      onToast(`Updated commission ledger entry ${conv.clickRef}.`);
    } catch (err) {
      setConversionError(
        err instanceof Error ? err.message : 'Failed to update conversion entry.'
      );
    } finally {
      setSavingConversionId(null);
    }
  };

  const previewCommissionCents = useMemo(() => {
    if (!conversionDraft) return 0;
    const isConfirmed =
      conversionDraft.status === 'confirmed_sale' ||
      conversionDraft.status === 'paid_out';
    if (!isConfirmed) return 0;
    const sale = Math.max(0, Math.round(Number(conversionDraft.confirmedSaleAmountUsd) || 0));
    const bps = Math.max(0, Math.round((Number(conversionDraft.ratePercent) || 0) * 100));
    return Math.round((sale * 100 * bps) / 10000);
  }, [conversionDraft]);

  return (
    <div className="space-y-8">
      {/* Commission Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <span className="text-xs text-zinc-500 block">Outbound Clicks</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1 block">
            {summary.totalClicks}
          </span>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <span className="text-xs text-zinc-500 block">Confirmed Sales</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1 block">
            {summary.confirmedCount}
          </span>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <span className="text-xs text-zinc-500 block">Earned Commission</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1 block">
            {formatCentsUsd(summary.earnedCents)}
          </span>
        </div>
        <div className="bg-white border border-zinc-200 rounded-xl p-4">
          <span className="text-xs text-zinc-500 block">Paid Out</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1 block">
            {formatCentsUsd(summary.paidOutCents)}
          </span>
        </div>
      </section>

      {/* Personal Business Account & Payout Routing */}
      <BusinessAccountSection onToast={onToast} />

      {/* Quarterly Rental Frequency & Commission Trends */}
      <QuarterlyTrendsSection
        reservations={reservations}
        conversions={conversions}
        todayIso={todayIso}
      />

      {/* Honest Enrollment & Reconciliation Guide */}
      <section className="bg-white border border-zinc-200 rounded-xl p-5 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs text-zinc-700 leading-relaxed">
          <p className="font-semibold text-zinc-900">
            How retailer affiliate enrollment and sale confirmation work
          </p>
          <p>
            1) Enroll directly in each external portal below (Amazon Associates, B&amp;H Photo
            Affiliates, Adorama Impact, or brand partner portals) to receive your official
            tracking tag/ID. 2) Paste your tag here and set Status to Active — FrameLocker
            automatically appends your tag to every storefront buy link and records a unique click
            reference. 3) When a sale appears in your Amazon Associates or Impact report, click{' '}
            <strong className="font-semibold text-zinc-900">Confirm Sale</strong> on the matching
            click below to lock the exact sold amount and commission payout.
          </p>
          {!isAdmin && (
            <p className="text-amber-800 font-medium pt-1">
              View-only mode: only studio admins can edit affiliate tags or confirm commission
              payouts.
            </p>
          )}
        </div>
      </section>

      {/* Affiliate Program Enrollment & Tag Setup */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">
            Retailer Affiliate Programs ({programs.length})
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Apply on each site, enter your approved tracking ID, and verify the commission rate.
          </p>
        </div>

        {programError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {programError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {programs.map((program) => {
            const draft = getProgramDraft(program);
            const safeSignupUrl = getSafeExternalUrl(program.signupUrl);
            const statusDisplay = formatStatusText(program.enrollmentStatus);
            const isSaving = savingProgramId === program.id;

            return (
              <form
                key={program.id}
                onSubmit={(e) => handleSaveProgram(e, program)}
                className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`font-semibold ${statusDisplay.className}`}>
                        {statusDisplay.label}
                      </span>
                      <span className="text-zinc-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-zinc-600">
                        {formatRatePercent(program.commissionRateBps)} est. rate
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-zinc-900 mt-1">
                      {program.retailerName}
                    </h3>
                  </div>

                  {safeSignupUrl && (
                    <a
                      href={safeSignupUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-600/35 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Open Signup Portal</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor={`param-${program.id}`}
                      className="block text-xs font-semibold text-zinc-700 mb-1"
                    >
                      URL Parameter
                    </label>
                    <input
                      id={`param-${program.id}`}
                      type="text"
                      disabled={!isAdmin}
                      value={draft.paramName}
                      onChange={(e) =>
                        updateProgramDraft(program, { paramName: e.target.value })
                      }
                      placeholder="tag"
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg disabled:bg-zinc-50 disabled:text-zinc-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`tag-${program.id}`}
                      className="block text-xs font-semibold text-zinc-700 mb-1"
                    >
                      Your Affiliate Tag / ID
                    </label>
                    <input
                      id={`tag-${program.id}`}
                      type="text"
                      disabled={!isAdmin}
                      value={draft.affiliateTag}
                      onChange={(e) =>
                        updateProgramDraft(program, { affiliateTag: e.target.value })
                      }
                      placeholder="e.g. framelocker-20"
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg disabled:bg-zinc-50 disabled:text-zinc-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`rate-${program.id}`}
                      className="block text-xs font-semibold text-zinc-700 mb-1"
                    >
                      Commission Rate (%)
                    </label>
                    <input
                      id={`rate-${program.id}`}
                      type="number"
                      step="0.01"
                      min="0"
                      max="50"
                      disabled={!isAdmin}
                      value={draft.ratePercent}
                      onChange={(e) =>
                        updateProgramDraft(program, { ratePercent: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-zinc-300 rounded-lg disabled:bg-zinc-50 disabled:text-zinc-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`status-${program.id}`}
                      className="block text-xs font-semibold text-zinc-700 mb-1"
                    >
                      Program Status
                    </label>
                    <select
                      id={`status-${program.id}`}
                      disabled={!isAdmin}
                      value={draft.enrollmentStatus}
                      onChange={(e) =>
                        updateProgramDraft(program, { enrollmentStatus: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg disabled:bg-zinc-50 disabled:text-zinc-500"
                    >
                      <option value="pending_signup">Pending Signup</option>
                      <option value="active">Active (Auto-Tag Links)</option>
                      <option value="paused">Paused</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`notes-${program.id}`}
                    className="block text-xs font-semibold text-zinc-700 mb-1"
                  >
                    Account Notes
                  </label>
                  <input
                    id={`notes-${program.id}`}
                    type="text"
                    disabled={!isAdmin}
                    value={draft.notes}
                    onChange={(e) => updateProgramDraft(program, { notes: e.target.value })}
                    placeholder="Application status, Impact partner ID, or payout notes..."
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg disabled:bg-zinc-50 disabled:text-zinc-500"
                  />
                </div>

                {isAdmin && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-xs text-zinc-500 font-mono truncate">
                      ?{draft.paramName || 'tag'}={draft.affiliateTag || 'your-id'}
                    </span>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300 whitespace-nowrap shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {isSaving ? 'Saving...' : 'Save Program'}
                    </button>
                  </div>
                )}
              </form>
            );
          })}
        </div>
      </section>

      {/* Sales & Commission Confirmation Ledger */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">
              Sales &amp; Commission Confirmation Ledger
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Every outbound retailer click generates a reference ID for reconciling confirmed sales
              and percentage commissions.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-zinc-200 rounded-lg overflow-x-auto">
            {[
              { key: 'all', label: 'All' },
              { key: 'clicked', label: 'Awaiting Confirmation' },
              { key: 'confirmed_sale', label: 'Confirmed Sale' },
              { key: 'paid_out', label: 'Paid Out' },
              { key: 'voided', label: 'Voided' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.key
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {conversionError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {conversionError}
          </div>
        )}

        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          {filteredConversions.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="text-sm font-semibold text-zinc-900">
                No outbound affiliate clicks recorded yet.
              </p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                Click any &ldquo;Buy on Amazon&rdquo; or retailer link in the Storefront or Gear
                Bag to record a tracked click reference here for sale confirmation.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-stone-50 text-xs font-semibold text-zinc-600">
                    <th className="py-3 px-4">Click Ref</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Retailer &amp; Tag</th>
                    <th className="py-3 px-4">List / Rate</th>
                    <th className="py-3 px-4">Confirmed Commission</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Reconcile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs">
                  {filteredConversions.map((conv) => {
                    const statusMeta = formatStatusText(conv.status);
                    const isEditing = editingConversionId === conv.id && conversionDraft;
                    const isSaving = savingConversionId === conv.id;
                    const estimatedCents = Math.round(
                      (conv.productPriceUsd * 100 * conv.commissionRateBps) / 10000
                    );

                    return (
                      <React.Fragment key={conv.id}>
                        <tr className="hover:bg-stone-50/70 align-top">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-mono font-semibold text-zinc-900">
                              {conv.clickRef}
                            </div>
                            <div className="text-zinc-500 mt-0.5 font-mono tabular-nums">
                              {new Date(conv.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-zinc-900">
                              {conv.equipmentName}
                            </div>
                            <div className="text-zinc-500 mt-0.5 font-mono">
                              {conv.assetTag}
                              {conv.memberName ? ` · ${conv.memberName}` : ''}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-zinc-900">{conv.retailerName}</div>
                            <div className="text-zinc-500 font-mono mt-0.5">
                              {conv.affiliateTagUsed
                                ? `Tag: ${conv.affiliateTagUsed}`
                                : 'No active tag'}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                            <div className="text-zinc-900">
                              ${conv.productPriceUsd.toLocaleString()}
                            </div>
                            <div className="text-zinc-500 mt-0.5">
                              {formatRatePercent(conv.commissionRateBps)} (est.{' '}
                              {formatCentsUsd(estimatedCents)})
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                            {conv.confirmedCommissionCents != null ? (
                              <div>
                                <div className="font-semibold text-emerald-700">
                                  {formatCentsUsd(conv.confirmedCommissionCents)}
                                </div>
                                <div className="text-zinc-500 mt-0.5">
                                  on ${(conv.confirmedSaleAmountUsd || 0).toLocaleString()}
                                </div>
                              </div>
                            ) : (
                              <span className="text-zinc-400">Pending report</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className={`font-semibold ${statusMeta.className}`}>
                              {statusMeta.label}
                            </div>
                            {conv.externalOrderRef && (
                              <div className="font-mono text-zinc-500 mt-0.5">
                                Ref: {conv.externalOrderRef}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {isAdmin ? (
                              <button
                                type="button"
                                onClick={() =>
                                  isEditing
                                    ? setEditingConversionId(null)
                                    : beginEditConversion(conv)
                                }
                                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
                              >
                                {isEditing
                                  ? 'Close'
                                  : conv.status === 'clicked'
                                  ? 'Confirm Sale'
                                  : 'Edit Entry'}
                              </button>
                            ) : (
                              <span className="text-zinc-400">Admin only</span>
                            )}
                          </td>
                        </tr>

                        {isEditing && conversionDraft && (
                          <tr className="bg-stone-50">
                            <td colSpan={7} className="p-4 border-t border-zinc-200">
                              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                                <div>
                                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Outcome Status
                                  </label>
                                  <select
                                    value={conversionDraft.status}
                                    onChange={(e) =>
                                      setConversionDraft({
                                        ...conversionDraft,
                                        status: e.target.value,
                                      })
                                    }
                                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg"
                                  >
                                    <option value="clicked">Clicked (Pending)</option>
                                    <option value="confirmed_sale">Confirmed Sale</option>
                                    <option value="paid_out">Paid Out</option>
                                    <option value="voided">Voided / Returned</option>
                                  </select>
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Sold Amount (USD)
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={conversionDraft.confirmedSaleAmountUsd}
                                    onChange={(e) =>
                                      setConversionDraft({
                                        ...conversionDraft,
                                        confirmedSaleAmountUsd: e.target.value,
                                      })
                                    }
                                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-zinc-300 rounded-lg"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Commission (%)
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    max="50"
                                    step="0.01"
                                    value={conversionDraft.ratePercent}
                                    onChange={(e) =>
                                      setConversionDraft({
                                        ...conversionDraft,
                                        ratePercent: e.target.value,
                                      })
                                    }
                                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-zinc-300 rounded-lg"
                                  />
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Order / Report Ref
                                  </label>
                                  <input
                                    type="text"
                                    value={conversionDraft.externalOrderRef}
                                    onChange={(e) =>
                                      setConversionDraft({
                                        ...conversionDraft,
                                        externalOrderRef: e.target.value,
                                      })
                                    }
                                    placeholder="Amazon / Impact Order ID"
                                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-zinc-300 rounded-lg"
                                  />
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-3">
                                  <div className="text-right">
                                    <span className="block text-[11px] text-zinc-500">
                                      Commission
                                    </span>
                                    <span className="font-mono tabular-nums font-bold text-emerald-700">
                                      {formatCentsUsd(previewCommissionCents)}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handleSaveConversion(conv)}
                                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300 whitespace-nowrap"
                                  >
                                    {isSaving ? 'Saving...' : 'Save Confirmation'}
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
