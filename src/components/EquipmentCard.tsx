import { useState } from 'react';
import { Calendar, Check, ExternalLink, Scale, ShoppingBag } from 'lucide-react';
import type { AffiliateProgram, EquipmentItem } from '../types.ts';
import { getAffiliateTaggedUrl } from '../lib/urls.ts';
import { EquipmentImage } from './EquipmentImage.tsx';

interface EquipmentCardProps {
  item: EquipmentItem;
  filterStartDate: string;
  filterEndDate: string;
  todayIso: string;
  affiliatePrograms: AffiliateProgram[];
  isCompared: boolean;
  compareDisabled: boolean;
  onToggleCompare: (item: EquipmentItem) => void;
  onTrackAffiliateClick: (item: EquipmentItem, retailerName: string, rawUrl: string) => void;
  onAddToBag: (item: EquipmentItem) => void;
  onReserve: (item: EquipmentItem) => void;
  onInspect: (item: EquipmentItem) => void;
}

function getStoreAvailabilityLabel(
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

export function EquipmentCard({
  item,
  filterStartDate,
  filterEndDate,
  todayIso,
  affiliatePrograms,
  isCompared,
  compareDisabled,
  onToggleCompare,
  onTrackAffiliateClick,
  onAddToBag,
  onReserve,
  onInspect,
}: EquipmentCardProps) {
  const [justAdded, setJustAdded] = useState(false);

  const stockInfo = getStoreAvailabilityLabel(
    item,
    filterStartDate,
    filterEndDate,
    todayIso
  );

  const rawPrimaryUrl = item.purchaseLink || item.purchaseLinks?.[0]?.url || '';
  const primaryRetailerLabel =
    item.purchaseLinks?.find((l) => l.url === item.purchaseLink)?.retailer ||
    item.purchaseLinks?.[0]?.retailer ||
    'Amazon Prime';
  const safePrimaryUrl = getAffiliateTaggedUrl(
    rawPrimaryUrl,
    primaryRetailerLabel,
    affiliatePrograms
  );
  const secondaryRetailers = (item.purchaseLinks || []).filter(
    (l) => l.url !== rawPrimaryUrl
  );

  const handleBagClick = () => {
    onAddToBag(item);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-sm">
      <button
        type="button"
        onClick={() => onInspect(item)}
        className="aspect-[4/3] w-full bg-zinc-100 overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
      >
        <EquipmentImage
          src={item.imageUrl}
          alt={item.name}
          category={item.category}
          className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
        />
      </button>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-500 uppercase tracking-wider truncate">
              {item.brand} · {item.category}
            </span>
            <span
              className={`font-medium shrink-0 tabular-nums ${
                stockInfo.tone === 'green'
                  ? 'text-emerald-700'
                  : stockInfo.tone === 'amber'
                  ? 'text-amber-700'
                  : stockInfo.tone === 'red'
                  ? 'text-red-700'
                  : 'text-zinc-500'
              }`}
            >
              {stockInfo.label}
            </span>
          </div>

          <h3 className="text-base font-semibold text-zinc-900 leading-snug">
            <button
              type="button"
              onClick={() => onInspect(item)}
              className="text-left hover:text-amber-700 transition-colors focus-visible:outline-none focus-visible:underline"
            >
              {item.name}
            </button>
          </h3>

          <div className="flex items-baseline gap-2.5 pt-0.5">
            <span className="text-[15px] font-bold font-mono tabular-nums text-zinc-900">
              ${item.replacementValue.toLocaleString()}
            </span>
            <span className="text-xs text-zinc-500">
              {item.conditionGrade} Condition
            </span>
          </div>

          <p className="text-xs text-zinc-600 line-clamp-2 leading-relaxed pt-0.5">
            {item.description}
          </p>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-zinc-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBagClick}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Added to Bag
                </>
              ) : (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Add to Bag
                </>
              )}
            </button>

            {safePrimaryUrl ? (
              <a
                href={safePrimaryUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  onTrackAffiliateClick(item, primaryRetailerLabel, rawPrimaryUrl)
                }
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-amber-600/35 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Buy on Amazon</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onInspect(item)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 whitespace-nowrap shrink-0"
              >
                View Specs
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
            <div className="flex items-center gap-2 min-w-0 truncate">
              <button
                type="button"
                onClick={() => onInspect(item)}
                className="hover:text-zinc-900 hover:underline whitespace-nowrap"
              >
                Specs &amp; Retailers
              </button>
              {secondaryRetailers.slice(0, 1).map((r) => {
                const safeR = getAffiliateTaggedUrl(r.url, r.retailer, affiliatePrograms);
                if (!safeR) return null;
                return (
                  <span key={r.retailer} className="inline-flex items-center gap-2 truncate">
                    <span aria-hidden="true">·</span>
                    <a
                      href={safeR}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onTrackAffiliateClick(item, r.retailer, r.url)}
                      className="hover:text-zinc-900 hover:underline truncate"
                    >
                      {r.retailer}
                    </a>
                  </span>
                );
              })}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onToggleCompare(item)}
                disabled={compareDisabled}
                aria-pressed={isCompared}
                title={
                  compareDisabled
                    ? 'Maximum 3 items can be compared at once'
                    : isCompared
                    ? 'Remove from side-by-side comparison'
                    : 'Add to side-by-side comparison'
                }
                className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
                  isCompared
                    ? 'text-amber-700 font-semibold'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {isCompared ? (
                  <>
                    <Check className="w-3 h-3" />
                    <span>Comparing</span>
                  </>
                ) : (
                  <>
                    <Scale className="w-3 h-3" />
                    <span>Compare</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onReserve(item)}
                disabled={item.operationalStatus !== 'available'}
                className="inline-flex items-center gap-1 text-zinc-600 hover:text-zinc-900 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              >
                <Calendar className="w-3 h-3" />
                <span>Reserve</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
