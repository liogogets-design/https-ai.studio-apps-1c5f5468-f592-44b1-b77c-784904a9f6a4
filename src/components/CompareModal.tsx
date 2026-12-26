import { useEffect } from 'react';
import {
  Calendar,
  Check,
  ExternalLink,
  Scale,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { AffiliateProgram, EquipmentItem } from '../types.ts';
import { getAffiliateTaggedUrl } from '../lib/urls.ts';
import { EquipmentImage } from './EquipmentImage.tsx';

interface CompareModalProps {
  items: EquipmentItem[];
  filterStartDate: string;
  filterEndDate: string;
  todayIso: string;
  affiliatePrograms: AffiliateProgram[];
  onTrackAffiliateClick: (item: EquipmentItem, retailerName: string, rawUrl: string) => void;
  onRemoveItem: (equipmentId: number) => void;
  onAddToBag: (item: EquipmentItem) => void;
  onReserve: (item: EquipmentItem) => void;
  onInspect: (item: EquipmentItem) => void;
  onClose: () => void;
}

function getAvailabilityMeta(
  item: EquipmentItem,
  filterStartDate: string,
  filterEndDate: string,
  todayIso: string
) {
  if (item.operationalStatus === 'maintenance') {
    return { tone: 'amber' as const, label: 'In Service' };
  }
  if (item.operationalStatus === 'retired') {
    return { tone: 'muted' as const, label: 'Discontinued' };
  }

  if (filterStartDate && filterEndDate && filterStartDate <= filterEndDate) {
    const conflict = item.activeBookings.find(
      (b) => b.startDate <= filterEndDate && b.endDate >= filterStartDate
    );
    if (conflict) {
      return {
        tone: 'red' as const,
        label: `On Shoot ${conflict.startDate}–${conflict.endDate}`,
      };
    }
    return { tone: 'green' as const, label: 'Open for Dates' };
  }

  const outNow = item.activeBookings.find(
    (b) =>
      b.status === 'checked_out' ||
      (b.startDate <= todayIso && b.endDate >= todayIso)
  );
  if (outNow) {
    return {
      tone: 'amber' as const,
      label: `On Shoot · Back ${outNow.endDate}`,
    };
  }

  return { tone: 'green' as const, label: 'In Stock' };
}

export function CompareModal({
  items,
  filterStartDate,
  filterEndDate,
  todayIso,
  affiliatePrograms,
  onTrackAffiliateClick,
  onRemoveItem,
  onAddToBag,
  onReserve,
  onInspect,
  onClose,
}: CompareModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (items.length === 0) return null;

  const prices = items.map((i) => i.replacementValue);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const hasPriceSpread = maxPrice > minPrice;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-modal-title"
    >
      <div className="bg-white border border-zinc-200 rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-zinc-200 bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Scale className="w-4 h-4 text-amber-700 shrink-0" />
            <div className="min-w-0">
              <h2
                id="compare-modal-title"
                className="text-base font-semibold text-zinc-900 truncate"
              >
                Side-by-Side Equipment Comparison ({items.length})
              </h2>
              <p className="text-xs text-zinc-500 truncate">
                Compare pricing, brand specs, included kit contents, and live vault availability
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors shrink-0"
            aria-label="Close comparison dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-zinc-200 bg-stone-50/70 align-top">
                <th className="w-44 py-4 px-5 text-xs font-semibold text-zinc-600 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200">
                  Specification
                </th>
                {items.map((item) => (
                  <th key={item.id} className="p-4 align-top min-w-[210px]">
                    <div className="space-y-3 font-normal">
                      <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-zinc-200 bg-zinc-100">
                        <EquipmentImage
                          src={item.imageUrl}
                          alt={item.name}
                          category={item.category}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] uppercase tracking-wider text-zinc-500 truncate">
                            {item.brand}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            className="text-xs text-zinc-400 hover:text-red-700 whitespace-nowrap shrink-0"
                          >
                            Remove
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onInspect(item);
                          }}
                          className="text-sm font-semibold text-zinc-900 text-left hover:text-amber-700 transition-colors leading-snug block"
                        >
                          {item.name}
                        </button>
                        <span className="block font-mono text-xs text-zinc-500">
                          {item.assetTag}
                        </span>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-zinc-200 text-xs">
              {/* Price Row */}
              <tr>
                <th
                  scope="row"
                  className="py-3.5 px-5 font-semibold text-zinc-700 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200 align-top"
                >
                  Price / Value
                </th>
                {items.map((item) => {
                  const isLowest = hasPriceSpread && item.replacementValue === minPrice;
                  return (
                    <td key={item.id} className="py-3.5 px-4 align-top">
                      <div className="text-base font-bold font-mono tabular-nums text-zinc-900">
                        ${item.replacementValue.toLocaleString()}
                      </div>
                      {isLowest && (
                        <span className="text-[11px] font-medium text-emerald-700 mt-0.5 block">
                          Lowest price in selection
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>

              {/* Brand Row */}
              <tr>
                <th
                  scope="row"
                  className="py-3.5 px-5 font-semibold text-zinc-700 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200"
                >
                  Brand
                </th>
                {items.map((item) => (
                  <td key={item.id} className="py-3.5 px-4 font-medium text-zinc-900">
                    {item.brand}
                  </td>
                ))}
              </tr>

              {/* Category Row */}
              <tr>
                <th
                  scope="row"
                  className="py-3.5 px-5 font-semibold text-zinc-700 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200"
                >
                  Category
                </th>
                {items.map((item) => (
                  <td key={item.id} className="py-3.5 px-4 text-zinc-800">
                    {item.category}
                  </td>
                ))}
              </tr>

              {/* Availability Row */}
              <tr>
                <th
                  scope="row"
                  className="py-3.5 px-5 font-semibold text-zinc-700 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200"
                >
                  Availability
                </th>
                {items.map((item) => {
                  const stock = getAvailabilityMeta(
                    item,
                    filterStartDate,
                    filterEndDate,
                    todayIso
                  );
                  return (
                    <td key={item.id} className="py-3.5 px-4">
                      <span
                        className={`font-semibold tabular-nums ${
                          stock.tone === 'green'
                            ? 'text-emerald-700'
                            : stock.tone === 'amber'
                            ? 'text-amber-700'
                            : stock.tone === 'red'
                            ? 'text-red-700'
                            : 'text-zinc-500'
                        }`}
                      >
                        {stock.label}
                      </span>
                    </td>
                  );
                })}
              </tr>

              {/* Condition Grade Row */}
              <tr>
                <th
                  scope="row"
                  className="py-3.5 px-5 font-semibold text-zinc-700 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200"
                >
                  Condition Grade
                </th>
                {items.map((item) => (
                  <td key={item.id} className="py-3.5 px-4 text-zinc-900 font-medium">
                    {item.conditionGrade}
                  </td>
                ))}
              </tr>

              {/* Location & Serial Row */}
              <tr>
                <th
                  scope="row"
                  className="py-3.5 px-5 font-semibold text-zinc-700 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200 align-top"
                >
                  Vault Shelf &amp; Serial
                </th>
                {items.map((item) => (
                  <td key={item.id} className="py-3.5 px-4 align-top space-y-1">
                    <div className="text-zinc-900">{item.locationBay}</div>
                    <div className="font-mono text-zinc-500">{item.serialNumber}</div>
                  </td>
                ))}
              </tr>

              {/* Overview Row */}
              <tr>
                <th
                  scope="row"
                  className="py-3.5 px-5 font-semibold text-zinc-700 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200 align-top"
                >
                  Overview
                </th>
                {items.map((item) => (
                  <td key={item.id} className="py-3.5 px-4 align-top text-zinc-600 leading-relaxed">
                    {item.description}
                  </td>
                ))}
              </tr>

              {/* Included Kit Contents Row */}
              <tr>
                <th
                  scope="row"
                  className="py-3.5 px-5 font-semibold text-zinc-700 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200 align-top"
                >
                  Included Kit Manifest
                </th>
                {items.map((item) => {
                  const lines = item.kitContents
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  return (
                    <td key={item.id} className="py-3.5 px-4 align-top">
                      {lines.length === 0 ? (
                        <span className="text-zinc-400">Standard body / unit</span>
                      ) : (
                        <ul className="space-y-1.5 text-zinc-700">
                          {lines.map((line) => (
                            <li key={line} className="flex items-start gap-1.5">
                              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  );
                })}
              </tr>

              {/* Retailers & Actions Row */}
              <tr>
                <th
                  scope="row"
                  className="py-4 px-5 font-semibold text-zinc-700 sticky left-0 z-10 bg-stone-50 border-r border-zinc-200 align-top"
                >
                  Purchase &amp; Lending
                </th>
                {items.map((item) => {
                  const rawPrimaryUrl =
                    item.purchaseLink || item.purchaseLinks?.[0]?.url || '';
                  const primaryLabel =
                    item.purchaseLinks?.find((l) => l.url === item.purchaseLink)
                      ?.retailer ||
                    item.purchaseLinks?.[0]?.retailer ||
                    'Amazon Prime';
                  const safePrimaryUrl = getAffiliateTaggedUrl(
                    rawPrimaryUrl,
                    primaryLabel,
                    affiliatePrograms
                  );

                  return (
                    <td key={item.id} className="py-4 px-4 align-top">
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => onAddToBag(item)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 transition-colors whitespace-nowrap"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Add to Bag
                        </button>

                        {safePrimaryUrl && (
                          <a
                            href={safePrimaryUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              onTrackAffiliateClick(item, primaryLabel, rawPrimaryUrl)
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-amber-600/35 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap"
                          >
                            <span>Buy on Amazon</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}

                        <button
                          type="button"
                          disabled={item.operationalStatus !== 'available'}
                          onClick={() => {
                            onClose();
                            onReserve(item);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          Reserve Dates
                        </button>
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
