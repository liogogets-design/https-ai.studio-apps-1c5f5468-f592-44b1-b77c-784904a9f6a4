import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AffiliateConversion, ReservationItem } from '../types.ts';

interface QuarterlyTrendsSectionProps {
  reservations: ReservationItem[];
  conversions: AffiliateConversion[];
  todayIso: string;
}

type Granularity = 'weekly' | 'monthly';

interface TrendBucket {
  key: string;
  label: string;
  rangeLabel: string;
  rentals: number;
  clicks: number;
  commissionUsd: number;
}

interface CategoryBucket {
  category: string;
  rentals: number;
  activeDays: number;
}

function parseIsoDay(iso: string): Date {
  const clean = iso.slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function formatShortDate(dt: Date): string {
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatMonthLabel(dt: Date): string {
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

function diffDaysInclusive(startIso: string, endIso: string): number {
  const a = parseIsoDay(startIso).getTime();
  const b = parseIsoDay(endIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 1;
  return Math.round((b - a) / 86400000) + 1;
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  dataKey?: string;
  color?: string;
  payload?: TrendBucket;
}

function TrendTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-white border border-zinc-200 rounded-lg shadow-md px-3.5 py-2.5 text-xs space-y-1.5">
      <div className="font-semibold text-zinc-900 border-b border-zinc-100 pb-1">
        {row.rangeLabel}
      </div>
      <div className="flex items-center justify-between gap-6">
        <span className="text-zinc-600">Equipment Rentals</span>
        <span className="font-mono tabular-nums font-semibold text-zinc-900">
          {row.rentals}
        </span>
      </div>
      <div className="flex items-center justify-between gap-6">
        <span className="text-zinc-600">Affiliate Clicks</span>
        <span className="font-mono tabular-nums font-medium text-zinc-700">
          {row.clicks}
        </span>
      </div>
      <div className="flex items-center justify-between gap-6">
        <span className="text-amber-800">Commission Earned</span>
        <span className="font-mono tabular-nums font-semibold text-amber-700">
          ${row.commissionUsd.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </span>
      </div>
    </div>
  );
}

interface CategoryTooltipPayloadItem {
  payload?: CategoryBucket;
}

function CategoryTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: CategoryTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-white border border-zinc-200 rounded-lg shadow-md px-3.5 py-2.5 text-xs space-y-1">
      <div className="font-semibold text-zinc-900">{row.category}</div>
      <div className="flex items-center justify-between gap-5">
        <span className="text-zinc-600">Bookings (90d)</span>
        <span className="font-mono tabular-nums font-semibold text-zinc-900">
          {row.rentals}
        </span>
      </div>
      <div className="flex items-center justify-between gap-5">
        <span className="text-zinc-600">Total Shoot Days</span>
        <span className="font-mono tabular-nums text-zinc-700">{row.activeDays}d</span>
      </div>
    </div>
  );
}

export function QuarterlyTrendsSection({
  reservations,
  conversions,
  todayIso,
}: QuarterlyTrendsSectionProps) {
  const [granularity, setGranularity] = useState<Granularity>('weekly');

  const analytics = useMemo(() => {
    const endDate = parseIsoDay(todayIso);
    // 13 full 7-day buckets = 91 days (trailing quarter)
    const startDate = new Date(endDate.getTime() - 90 * 86400000);
    const startMs = startDate.getTime();
    const endMs = endDate.getTime() + 86400000 - 1;

    const weeklyBuckets: TrendBucket[] = [];
    for (let i = 0; i < 13; i += 1) {
      const bucketStart = new Date(startMs + i * 7 * 86400000);
      const bucketEnd = new Date(
        Math.min(endDate.getTime(), bucketStart.getTime() + 6 * 86400000)
      );
      weeklyBuckets.push({
        key: `w-${i}`,
        label: formatShortDate(bucketStart),
        rangeLabel: `${formatShortDate(bucketStart)} – ${formatShortDate(bucketEnd)}`,
        rentals: 0,
        clicks: 0,
        commissionUsd: 0,
      });
    }

    const monthlyMap = new Map<string, TrendBucket>();
    // Pre-seed the 4 calendar months touched by the trailing 90 days so ordering is chronological
    const cursor = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1));
    const endMonthStart = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), 1));
    while (cursor.getTime() <= endMonthStart.getTime()) {
      const monthKey = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(
        2,
        '0'
      )}`;
      const label = formatMonthLabel(cursor);
      monthlyMap.set(monthKey, {
        key: monthKey,
        label,
        rangeLabel: cursor.toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }),
        rentals: 0,
        clicks: 0,
        commissionUsd: 0,
      });
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }

    const categoryMap = new Map<string, CategoryBucket>();
    let totalRentals90d = 0;
    let totalCommissionCents90d = 0;
    let totalClicks90d = 0;

    for (const res of reservations) {
      if (res.status === 'cancelled') continue;
      const dt = parseIsoDay(res.startDate);
      const ms = dt.getTime();
      if (Number.isNaN(ms) || ms < startMs || ms > endMs) continue;

      totalRentals90d += 1;

      const weekIdx = Math.min(
        12,
        Math.max(0, Math.floor((ms - startMs) / (7 * 86400000)))
      );
      weeklyBuckets[weekIdx].rentals += 1;

      const monthKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const mBucket = monthlyMap.get(monthKey);
      if (mBucket) {
        mBucket.rentals += 1;
      }

      const cat = res.equipmentCategory || 'Other';
      const shootDays = diffDaysInclusive(res.startDate, res.endDate);
      const existingCat = categoryMap.get(cat);
      if (existingCat) {
        existingCat.rentals += 1;
        existingCat.activeDays += shootDays;
      } else {
        categoryMap.set(cat, {
          category: cat,
          rentals: 1,
          activeDays: shootDays,
        });
      }
    }

    for (const conv of conversions) {
      const rawDate = conv.confirmedAt || conv.createdAt;
      const dt = parseIsoDay(rawDate);
      const ms = dt.getTime();
      if (Number.isNaN(ms) || ms < startMs || ms > endMs) continue;

      totalClicks90d += 1;
      const weekIdx = Math.min(
        12,
        Math.max(0, Math.floor((ms - startMs) / (7 * 86400000)))
      );
      weeklyBuckets[weekIdx].clicks += 1;

      const monthKey = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const mBucket = monthlyMap.get(monthKey);
      if (mBucket) {
        mBucket.clicks += 1;
      }

      const isConfirmed =
        conv.status === 'confirmed_sale' || conv.status === 'paid_out';
      if (isConfirmed && conv.confirmedCommissionCents) {
        totalCommissionCents90d += conv.confirmedCommissionCents;
        const usd = conv.confirmedCommissionCents / 100;
        weeklyBuckets[weekIdx].commissionUsd = Number(
          (weeklyBuckets[weekIdx].commissionUsd + usd).toFixed(2)
        );
        if (mBucket) {
          mBucket.commissionUsd = Number((mBucket.commissionUsd + usd).toFixed(2));
        }
      }
    }

    const monthlyBuckets = Array.from(monthlyMap.values());
    const categoryFrequency = Array.from(categoryMap.values()).sort((a, b) => {
      if (b.rentals !== a.rentals) return b.rentals - a.rentals;
      return b.activeDays - a.activeDays;
    });

    const topCategory = categoryFrequency[0]?.category || '—';

    return {
      weeklyBuckets,
      monthlyBuckets,
      categoryFrequency,
      totalRentals90d,
      totalCommissionCents90d,
      totalClicks90d,
      topCategory,
      windowLabel: `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`,
    };
  }, [reservations, conversions, todayIso]);

  const seriesData =
    granularity === 'weekly' ? analytics.weeklyBuckets : analytics.monthlyBuckets;

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">
            Last Quarter Rental Frequency &amp; Commission Trends
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5 font-mono tabular-nums">
            Trailing 90-day window ({analytics.windowLabel}) · {analytics.totalRentals90d}{' '}
            rentals · $
            {(analytics.totalCommissionCents90d / 100).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{' '}
            confirmed commission · Top category: {analytics.topCategory}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-zinc-200 rounded-lg self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setGranularity('weekly')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              granularity === 'weekly'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Weekly (13 Weeks)
          </button>
          <button
            type="button"
            onClick={() => setGranularity('monthly')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              granularity === 'monthly'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Monthly Rollup
          </button>
        </div>
      </div>

      {analytics.totalRentals90d === 0 && analytics.totalClicks90d === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-1.5">
          <p className="text-sm font-semibold text-zinc-900">
            No rental or commission activity logged in the last 90 days.
          </p>
          <p className="text-xs text-zinc-500">
            Studio reservations and confirmed affiliate sales will populate quarterly trend charts automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Chart: Time-Series Rentals + Commissions */}
          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  Rental Volume vs. Affiliate Commissions
                </h3>
                <p className="text-xs text-zinc-500">
                  Studio check-outs and confirmed affiliate payouts over time
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-zinc-600 shrink-0">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm bg-zinc-900 inline-block"
                    aria-hidden="true"
                  />
                  <span>Rentals</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-0.5 bg-amber-700 inline-block"
                    aria-hidden="true"
                  />
                  <span>Commission ($)</span>
                </span>
              </div>
            </div>

            <div className="h-[260px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart
                  data={seriesData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#71717a' }}
                    tickLine={false}
                    axisLine={{ stroke: '#e4e4e7' }}
                  />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#71717a' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#b45309' }}
                    tickFormatter={(val) => `$${val}`}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip content={<TrendTooltip />} />
                  <Bar
                    yAxisId="left"
                    dataKey="rentals"
                    name="Rentals"
                    fill="#18181b"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={granularity === 'weekly' ? 24 : 44}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="commissionUsd"
                    name="Commission ($)"
                    stroke="#b45309"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#b45309', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#b45309', stroke: '#fff', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right Chart: Rental Frequency by Category */}
          <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  Rental Frequency by Equipment Type
                </h3>
                <p className="text-xs text-zinc-500">
                  Most booked categories across the last 90 days
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs text-zinc-500 shrink-0">
                {analytics.categoryFrequency.length} active types
              </span>
            </div>

            {analytics.categoryFrequency.length === 0 ? (
              <div className="h-[260px] flex items-center justify-center text-xs text-zinc-500">
                No category rentals recorded in the last quarter.
              </div>
            ) : (
              <div className="h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={analytics.categoryFrequency}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#71717a' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e4e4e7' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={112}
                      tick={{ fontSize: 11, fill: '#27272a' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: '#fafaf9' }}
                      content={<CategoryTooltip />}
                    />
                    <Bar dataKey="rentals" radius={[0, 4, 4, 0]} maxBarSize={18}>
                      {analytics.categoryFrequency.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={idx === 0 ? '#b45309' : '#27272a'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
