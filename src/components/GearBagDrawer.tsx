import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { AffiliateProgram, EquipmentItem } from '../types.ts';
import { getAffiliateTaggedUrl } from '../lib/urls.ts';
import { EquipmentImage } from './EquipmentImage.tsx';

export interface BagLineItem {
  item: EquipmentItem;
  quantity: number;
}

interface GearBagDrawerProps {
  open: boolean;
  items: BagLineItem[];
  affiliatePrograms: AffiliateProgram[];
  onTrackAffiliateClick: (item: EquipmentItem, retailerName: string, rawUrl: string) => void;
  onClose: () => void;
  onUpdateQuantity: (equipmentId: number, delta: number) => void;
  onRemoveItem: (equipmentId: number) => void;
  onClearBag: () => void;
  onReserveItem: (item: EquipmentItem) => void;
}

export function GearBagDrawer({
  open,
  items,
  affiliatePrograms,
  onTrackAffiliateClick,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearBag,
  onReserveItem,
}: GearBagDrawerProps) {
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, entry) => sum + entry.item.replacementValue * entry.quantity,
    0
  );
  const totalCount = items.reduce((sum, entry) => sum + entry.quantity, 0);

  const handleConfirmOrder = () => {
    const orderNumber = `PO-${new Date().getFullYear()}-${String(
      Math.floor(1000 + Math.random() * 9000)
    )}`;
    setSubmittedRef(orderNumber);
    onClearBag();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gear-bag-title"
    >
      <div className="bg-white w-full max-w-md h-full flex flex-col border-l border-zinc-200 shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-zinc-900" />
            <h2 id="gear-bag-title" className="text-base font-semibold text-zinc-900">
              Gear Bag ({totalCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmittedRef(null);
              onClose();
            }}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
            aria-label="Close gear bag"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {submittedRef ? (
            <div className="bg-stone-50 border border-zinc-200 rounded-xl p-6 text-center space-y-3">
              <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" />
              <h3 className="text-base font-semibold text-zinc-900">
                Purchase Request {submittedRef} Confirmed
              </h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Your studio gear procurement summary has been logged. Use the individual
                Amazon Prime or retailer links on any catalog card to place direct orders.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmittedRef(null);
                  onClose();
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800"
              >
                Continue Shopping
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-8 h-8 text-zinc-300 mx-auto" strokeWidth={1.5} />
              <p className="text-sm font-semibold text-zinc-900">Your gear bag is empty</p>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                Add cameras, lenses, lighting, or audio packages from the storefront to compare
                totals or jump straight to Amazon Prime checkout.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800"
              >
                Browse Store
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200">
              {items.map(({ item, quantity }) => {
                const rawBuyUrl = item.purchaseLink || item.purchaseLinks?.[0]?.url || '';
                const retailerLabel =
                  item.purchaseLinks?.find((l) => l.url === item.purchaseLink)?.retailer ||
                  item.purchaseLinks?.[0]?.retailer ||
                  'Amazon Prime';
                const safeBuyUrl = getAffiliateTaggedUrl(
                  rawBuyUrl,
                  retailerLabel,
                  affiliatePrograms
                );
                return (
                  <li key={item.id} className="py-4 first:pt-0 space-y-3">
                    <div className="flex gap-3.5">
                      <div className="w-20 aspect-[4/3] rounded-lg overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0">
                        <EquipmentImage
                          src={item.imageUrl}
                          alt={item.name}
                          category={item.category}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs text-zinc-500">{item.brand}</p>
                            <h3 className="text-sm font-semibold text-zinc-900 leading-snug">
                              {item.name}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-zinc-400 hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-zinc-200 rounded-lg">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.id, -1)}
                              aria-label="Decrease quantity"
                              className="p-1.5 text-zinc-600 hover:text-zinc-900"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2.5 text-xs font-mono tabular-nums text-zinc-900">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.id, 1)}
                              aria-label="Increase quantity"
                              className="p-1.5 text-zinc-600 hover:text-zinc-900"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <span className="text-sm font-semibold font-mono tabular-nums text-zinc-900">
                            ${(item.replacementValue * quantity).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-xs pt-1">
                      {safeBuyUrl ? (
                        <a
                          href={safeBuyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            onTrackAffiliateClick(item, retailerLabel, rawBuyUrl)
                          }
                          className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
                        >
                          <span>Buy on Amazon Prime</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onReserveItem(item);
                        }}
                        className="text-zinc-600 hover:text-zinc-900 hover:underline"
                      >
                        Or reserve for shoot
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && !submittedRef && (
          <div className="border-t border-zinc-200 p-6 bg-stone-50 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">Estimated Total ({totalCount} items)</span>
              <span className="text-lg font-bold font-mono tabular-nums text-zinc-900">
                ${subtotal.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={handleConfirmOrder}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 transition-colors"
            >
              Submit Studio Purchase Request
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
