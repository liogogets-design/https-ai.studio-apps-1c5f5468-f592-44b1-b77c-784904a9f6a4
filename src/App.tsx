import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { apiFetch } from './lib/api.ts';
import type {
  AffiliateConversion,
  AffiliateProgram,
  ConditionLogEntry,
  EquipmentItem,
  QuarterlyServiceAlert,
  ReservationItem,
} from './types.ts';
import { EquipmentCard } from './components/EquipmentCard.tsx';
import { ReserveModal } from './components/ReserveModal.tsx';
import { CheckInModal } from './components/CheckInModal.tsx';
import { EquipmentDetailModal } from './components/EquipmentDetailModal.tsx';
import { AddEquipmentModal } from './components/AddEquipmentModal.tsx';
import { EquipmentImage } from './components/EquipmentImage.tsx';
import { GearBagDrawer, type BagLineItem } from './components/GearBagDrawer.tsx';
import { AffiliatesView } from './components/AffiliatesView.tsx';
import { BrandLogo } from './components/BrandLogo.tsx';
import { CompareModal } from './components/CompareModal.tsx';
import { exportInventoryPdf } from './lib/exportInventoryPdf.ts';
import { GmailDispatchModal } from './components/GmailDispatchModal.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';

type ActiveTab = 'catalog' | 'affiliates' | 'bookings' | 'condition_log' | 'my_gear';

const CATEGORIES = [
  'All',
  'Cinema Kit',
  'Camera Body',
  'Lens',
  'Lighting',
  'Audio',
  'Stabilizer',
  'Monitor & Video',
  'Grip & Support',
  'Aerial & Drone',
  'Power & Media',
];
const CATALOG_PAGE_SIZE = 24;

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function SignInView() {
  const { signInWithGoogle, authError, loading } = useAuth();

  return (
    <div className="min-h-screen bg-stone-50 text-zinc-900 flex flex-col">
      <header className="border-b border-zinc-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <BrandLogo />
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600">
            <span className="whitespace-nowrap shrink-0">Camera Vault</span>
            <span className="whitespace-nowrap shrink-0">Conflict-Free Scheduling</span>
            <span className="whitespace-nowrap shrink-0">Check-In Inspections</span>
          </nav>
          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            Sign In
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 lg:py-16 flex items-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch w-full">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-medium text-amber-700 tracking-wide">
                Studio Production Equipment Management
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 leading-tight [text-wrap:balance]">
                Reserve cameras and kits without booking collisions.
              </h1>
              <p className="text-base text-zinc-600 leading-relaxed max-w-prose">
                Browse studio-ready bodies, prime optics, lighting, and audio packages, lock
                inclusive shoot dates atomically, and log structured check-in condition notes on
                every return.
              </p>
            </div>

            <div className="border-t border-zinc-200 pt-5 space-y-3 text-sm text-zinc-700">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>Real-time availability filter across any pickup and return window</span>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>Transactional conflict detection prevents overlapping kit reservations</span>
              </div>
              <div className="flex items-start gap-3">
                <ClipboardCheck className="w-4 h-4 text-zinc-700 shrink-0 mt-0.5" />
                <span>Immutable check-in condition grading and maintenance bench holds</span>
              </div>
            </div>

            {authError && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {authError}
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={loading}
                className="inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                Sign in with Google
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[320px] lg:min-h-[460px] rounded-xl overflow-hidden border border-zinc-200 bg-zinc-900">
            <EquipmentImage
              src="/src/assets/images/hero_studio_vault_1795715870285.jpg"
              alt="Organized studio camera and lens vault"
              category="Studio Equipment Vault"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </main>
    </div>
  );
}

function StudioWorkspace() {
  const { dbUser, firebaseUser, signOutUser } = useAuth();
  const todayIso = useMemo(() => getTodayIso(), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('catalog');
  const [equipmentList, setEquipmentList] = useState<EquipmentItem[]>([]);
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [conditionLogs, setConditionLogs] = useState<ConditionLogEntry[]>([]);
  const [serviceAlerts, setServiceAlerts] = useState<QuarterlyServiceAlert[]>([]);
  const [affiliatePrograms, setAffiliatePrograms] = useState<AffiliateProgram[]>([]);
  const [affiliateConversions, setAffiliateConversions] = useState<AffiliateConversion[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Catalog storefront filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'name'>('featured');
  const [showDateCheck, setShowDateCheck] = useState(false);
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [onlyAvailableForDates, setOnlyAvailableForDates] = useState(false);
  const [catalogPage, setCatalogPage] = useState(1);

  // Storefront Gear Bag & Side-by-Side Comparison
  const [bagItems, setBagItems] = useState<BagLineItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Bookings & Condition Log filters
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [logFilterMode, setLogFilterMode] = useState<'all' | 'flagged_entries' | 'alerted_assets'>('all');
  const [selectedAlertEquipmentId, setSelectedAlertEquipmentId] = useState<number | null>(null);

  // Active Modals
  const [reserveTarget, setReserveTarget] = useState<EquipmentItem | null>(null);
  const [reserveModalOpen, setReserveModalOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<EquipmentItem | null>(null);
  const [checkInTarget, setCheckInTarget] = useState<ReservationItem | null>(null);
  const [addGearOpen, setAddGearOpen] = useState(false);
  const [gmailModalOpen, setGmailModalOpen] = useState(false);
  const [busyActionId, setBusyActionId] = useState<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const fetchAllData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [eqData, resData, logData, progData, convData] = await Promise.all([
        apiFetch<{ equipment: EquipmentItem[] }>('/api/equipment'),
        apiFetch<{ reservations: ReservationItem[] }>('/api/reservations'),
        apiFetch<{
          conditionLogs: ConditionLogEntry[];
          serviceAlerts?: QuarterlyServiceAlert[];
        }>('/api/condition-logs'),
        apiFetch<{ programs: AffiliateProgram[] }>('/api/affiliates/programs'),
        apiFetch<{ conversions: AffiliateConversion[] }>('/api/affiliates/conversions'),
      ]);
      setEquipmentList(eqData.equipment);
      setReservations(resData.reservations);
      setConditionLogs(logData.conditionLogs);
      setServiceAlerts(logData.serviceAlerts || []);
      setAffiliatePrograms(progData.programs);
      setAffiliateConversions(convData.conversions);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Unable to load studio equipment data.'
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (firebaseUser) {
      fetchAllData();
    }
  }, [firebaseUser, fetchAllData]);

  // Metrics
  const stats = useMemo(() => {
    const total = equipmentList.length;
    const maintenance = equipmentList.filter(
      (e) => e.operationalStatus === 'maintenance'
    ).length;
    const checkedOutIds = new Set(
      reservations.filter((r) => r.status === 'checked_out').map((r) => r.equipmentId)
    );
    const checkedOut = checkedOutIds.size;
    const readyInVault = equipmentList.filter(
      (e) => e.operationalStatus === 'available' && !checkedOutIds.has(e.id)
    ).length;
    return { total, readyInVault, checkedOut, maintenance };
  }, [equipmentList, reservations]);

  // Filtered & Sorted Equipment
  const filteredEquipment = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hasValidWindow =
      Boolean(filterStartDate && filterEndDate) && filterStartDate <= filterEndDate;

    const list = equipmentList.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) {
        return false;
      }
      if (q) {
        const haystack = `${item.assetTag} ${item.name} ${item.brand} ${item.locationBay} ${item.description}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (onlyAvailableForDates) {
        if (item.operationalStatus !== 'available') return false;
        if (hasValidWindow) {
          const conflict = item.activeBookings.some(
            (b) => b.startDate <= filterEndDate && b.endDate >= filterStartDate
          );
          if (conflict) return false;
        }
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.replacementValue - b.replacementValue);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.replacementValue - a.replacementValue);
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [
    equipmentList,
    selectedCategory,
    searchQuery,
    sortBy,
    onlyAvailableForDates,
    filterStartDate,
    filterEndDate,
  ]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: equipmentList.length };
    for (const item of equipmentList) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [equipmentList]);

  useEffect(() => {
    setCatalogPage(1);
  }, [
    searchQuery,
    selectedCategory,
    sortBy,
    onlyAvailableForDates,
    filterStartDate,
    filterEndDate,
  ]);

  const totalCatalogPages = Math.max(
    1,
    Math.ceil(filteredEquipment.length / CATALOG_PAGE_SIZE)
  );
  const safeCatalogPage = Math.min(catalogPage, totalCatalogPages);
  const paginatedEquipment = useMemo(() => {
    const startIdx = (safeCatalogPage - 1) * CATALOG_PAGE_SIZE;
    return filteredEquipment.slice(startIdx, startIdx + CATALOG_PAGE_SIZE);
  }, [filteredEquipment, safeCatalogPage]);

  const totalBagCount = useMemo(
    () => bagItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [bagItems]
  );

  const addToBag = (item: EquipmentItem) => {
    setBagItems((prev) => {
      const existing = prev.find((e) => e.item.id === item.id);
      if (existing) {
        return prev.map((e) =>
          e.item.id === item.id ? { ...e, quantity: e.quantity + 1 } : e
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
    showToast(`Added ${item.name} to your gear bag.`);
  };

  const updateBagQuantity = (equipmentId: number, delta: number) => {
    setBagItems((prev) =>
      prev
        .map((e) =>
          e.item.id === equipmentId ? { ...e, quantity: e.quantity + delta } : e
        )
        .filter((e) => e.quantity > 0)
    );
  };

  const removeFromBag = (equipmentId: number) => {
    setBagItems((prev) => prev.filter((e) => e.item.id !== equipmentId));
  };

  const compareItems = useMemo(
    () =>
      compareIds
        .map((id) => equipmentList.find((item) => item.id === id))
        .filter((item): item is EquipmentItem => Boolean(item)),
    [compareIds, equipmentList]
  );

  const toggleCompareItem = (item: EquipmentItem) => {
    setCompareIds((prev) => {
      if (prev.includes(item.id)) {
        return prev.filter((id) => id !== item.id);
      }
      if (prev.length >= 3) {
        showToast('You can compare up to 3 items side by side.');
        return prev;
      }
      return [...prev, item.id];
    });
  };

  const removeCompareItem = (equipmentId: number) => {
    setCompareIds((prev) => {
      const next = prev.filter((id) => id !== equipmentId);
      if (next.length < 2) {
        setCompareOpen(false);
      }
      return next;
    });
  };

  const handleExportInventory = () => {
    if (filteredEquipment.length === 0) return;
    const scopeParts: string[] = [];
    if (selectedCategory !== 'All') scopeParts.push(`Category: ${selectedCategory}`);
    if (onlyAvailableForDates) scopeParts.push('In Stock Only');
    if (searchQuery.trim()) scopeParts.push(`Search: "${searchQuery.trim()}"`);
    if (filterStartDate && filterEndDate) {
      scopeParts.push(`Dates: ${filterStartDate} to ${filterEndDate}`);
    }
    const scopeLabel =
      scopeParts.length > 0 ? scopeParts.join(' · ') : 'Full Studio Catalog';

    exportInventoryPdf({
      items: filteredEquipment,
      todayIso,
      scopeLabel,
    });
    showToast(
      `Exported PDF inventory report (${filteredEquipment.length} ${
        filteredEquipment.length === 1 ? 'item' : 'items'
      }).`
    );
  };

  // Filtered Reservations
  const filteredReservations = useMemo(() => {
    return reservations.filter((r) => {
      if (activeTab === 'my_gear' && dbUser && r.userId !== dbUser.id) {
        return false;
      }
      if (bookingStatusFilter !== 'all' && r.status !== bookingStatusFilter) {
        return false;
      }
      return true;
    });
  }, [reservations, activeTab, dbUser, bookingStatusFilter]);

  const alertedEquipmentMap = useMemo(() => {
    const map = new Map<number, QuarterlyServiceAlert[]>();
    for (const alert of serviceAlerts) {
      const list = map.get(alert.equipmentId) || [];
      list.push(alert);
      map.set(alert.equipmentId, list);
    }
    return map;
  }, [serviceAlerts]);

  const filteredLogs = useMemo(() => {
    return conditionLogs.filter((l) => {
      if (selectedAlertEquipmentId !== null && l.equipmentId !== selectedAlertEquipmentId) {
        return false;
      }
      if (logFilterMode === 'flagged_entries') {
        return l.issueFlagged || l.conditionGrade === 'Needs Service';
      }
      if (logFilterMode === 'alerted_assets') {
        return alertedEquipmentMap.has(l.equipmentId);
      }
      return true;
    });
  }, [conditionLogs, logFilterMode, selectedAlertEquipmentId, alertedEquipmentMap]);

  const handleMoveToMaintenance = async (equipmentId: number, assetTag: string) => {
    setBusyActionId(equipmentId);
    try {
      await apiFetch(`/api/equipment/${equipmentId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ operationalStatus: 'maintenance' }),
      });
      await fetchAllData();
      showToast(`${assetTag} moved to maintenance bench for service review.`);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Unable to move equipment to maintenance.'
      );
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCheckOut = async (reservation: ReservationItem) => {
    setBusyActionId(reservation.id);
    try {
      await apiFetch(`/api/reservations/${reservation.id}/checkout`, {
        method: 'POST',
        body: JSON.stringify({
          checkoutNotes: reservation.checkoutNotes || 'Released from studio vault.',
        }),
      });
      await fetchAllData();
      showToast(`${reservation.assetTag} marked checked out to ${reservation.memberName}.`);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCancelBooking = async (reservation: ReservationItem) => {
    setBusyActionId(reservation.id);
    try {
      await apiFetch(`/api/reservations/${reservation.id}/cancel`, {
        method: 'POST',
      });
      await fetchAllData();
      showToast(`Cancelled reservation for ${reservation.assetTag}.`);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to cancel reservation.');
    } finally {
      setBusyActionId(null);
    }
  };

  const openReserveFor = (item: EquipmentItem | null) => {
    setReserveTarget(item);
    setReserveModalOpen(true);
  };

  const hasActiveAffiliates = useMemo(
    () =>
      affiliatePrograms.some(
        (p) => p.enrollmentStatus === 'active' && p.affiliateTag.trim().length > 0
      ),
    [affiliatePrograms]
  );

  const trackAffiliateClick = useCallback(
    async (item: EquipmentItem, retailerName: string, rawUrl: string) => {
      if (!rawUrl) return;
      try {
        await apiFetch('/api/affiliates/clicks', {
          method: 'POST',
          keepalive: true,
          body: JSON.stringify({
            equipmentId: item.id,
            retailerName,
            targetUrl: rawUrl,
          }),
        });
        const convData = await apiFetch<{ conversions: AffiliateConversion[] }>(
          '/api/affiliates/conversions'
        );
        setAffiliateConversions(convData.conversions);
      } catch {
        // Outbound navigation proceeds unobstructed even if background click log fails
      }
    },
    []
  );

  return (
    <div className="min-h-screen bg-stone-50 text-zinc-900 flex flex-col">
      {/* Top Bar Contract: Zone 1 Brand — Zone 2 4 Nav Links — Zone 3 1 Primary CTA */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 rounded"
            aria-label="FrameLocker Store Home"
          >
            <BrandLogo />
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
            {(
              [
                { id: 'catalog', label: 'Store' },
                { id: 'affiliates', label: 'Affiliates' },
                { id: 'bookings', label: 'Bookings' },
                { id: 'condition_log', label: 'Condition Log' },
                { id: 'my_gear', label: 'My Gear' },
              ] as const
            ).map((nav) => {
              const active = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none ${
                    active
                      ? 'border-zinc-900 text-zinc-900 font-semibold'
                      : 'border-transparent text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setBagOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Gear Bag</span>
            <span className="font-mono tabular-nums">({totalBagCount})</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-8">
        {/* Studio Member Context & Quick Actions */}
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
              {activeTab === 'catalog' && 'Studio Camera & Production Store'}
              {activeTab === 'affiliates' && 'Affiliate Programs & Commission Ledger'}
              {activeTab === 'bookings' && 'Studio Bookings & Check-In Desk'}
              {activeTab === 'condition_log' && 'Equipment Condition Ledger'}
              {activeTab === 'my_gear' && 'My Reservations & Check-Ins'}
            </h1>
            <p className="text-sm text-zinc-600 mt-1">
              {activeTab === 'catalog' &&
                'Shop verified cinema cameras, lenses, gimbals, monitors, drones, grip, power, lighting, and audio kits with direct Amazon Prime and pro retailer links.'}
              {activeTab === 'affiliates' &&
                'Enroll in retailer affiliate programs, manage tracking tags, and confirm percentage commissions on sold hardware.'}
              {activeTab === 'bookings' &&
                'Track active check-outs, release upcoming kits, and log return inspection notes.'}
              {activeTab === 'condition_log' &&
                'Chronological audit log of every check-in inspection, wear report, and service hold.'}
              {activeTab === 'my_gear' &&
                'Manage your upcoming studio reservations and submit return condition inspections.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <PWAInstallButton />
            <span className="text-zinc-600">
              Signed in as{' '}
              <strong className="font-semibold text-zinc-900">
                {dbUser?.displayName || firebaseUser?.displayName || firebaseUser?.email}
              </strong>
            </span>
            <span className="text-zinc-300" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              onClick={() => setGmailModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Mail className="w-3.5 h-3.5 text-amber-700" />
              Send Gmail Notice
            </button>
            <button
              type="button"
              onClick={() => setAddGearOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Catalog Gear
            </button>
            <button
              type="button"
              onClick={fetchAllData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={signOutUser}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </section>

        {toast && (
          <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{toast}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-emerald-800 hover:underline font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        {dataError && (
          <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
              <span>{dataError}</span>
            </div>
            <button
              type="button"
              onClick={fetchAllData}
              className="font-semibold underline shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Summary Strip (Operations Views Only) */}
        {activeTab !== 'catalog' && activeTab !== 'affiliates' && (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-zinc-200 rounded-xl p-4">
              <span className="text-xs text-zinc-500 block">Cataloged Kits</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1 block">
                {stats.total}
              </span>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl p-4">
              <span className="text-xs text-zinc-500 block">Ready in Vault</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1 block">
                {stats.readyInVault}
              </span>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl p-4">
              <span className="text-xs text-zinc-500 block">Checked Out</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1 block">
                {stats.checkedOut}
              </span>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl p-4">
              <span className="text-xs text-zinc-500 block">Maintenance Hold</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1 block">
                {stats.maintenance}
              </span>
            </div>
          </section>
        )}

        {/* Admin Dashboard Automated Service Alert Banner */}
        {dbUser?.role === 'admin' &&
          serviceAlerts.length > 0 &&
          activeTab !== 'catalog' &&
          activeTab !== 'condition_log' && (
            <section className="bg-red-50/70 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <div className="font-semibold text-red-900">
                    Admin Maintenance Alert · {alertedEquipmentMap.size}{' '}
                    {alertedEquipmentMap.size === 1 ? 'asset requires' : 'assets require'}{' '}
                    service review
                  </div>
                  <p className="text-red-800 leading-relaxed">
                    Threshold reached (3+ flagged or &ldquo;Needs Service&rdquo; entries in a
                    single quarter):{' '}
                    <span className="font-mono font-medium">
                      {serviceAlerts
                        .slice(0, 3)
                        .map((a) => `${a.assetTag} (${a.quarter}: ${a.incidentCount})`)
                        .join(' · ')}
                      {serviceAlerts.length > 3
                        ? ` · +${serviceAlerts.length - 3} more`
                        : ''}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedAlertEquipmentId(null);
                  setLogFilterMode('alerted_assets');
                  setActiveTab('condition_log');
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Review in Condition Log
              </button>
            </section>
          )}

        {/* STOREFRONT CATALOG VIEW */}
        {activeTab === 'catalog' && (
          <section className="space-y-8">
            {/* Storefront Hero Showcase */}
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-center space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                  Featured Collection · Authorized Hardware
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 leading-tight [text-wrap:balance]">
                  Production-tested cameras, optics, gimbals, monitors, and studio kits ready to order.
                </h2>
                <p className="text-sm text-zinc-600 leading-relaxed max-w-lg">
                  Every cinema body, stabilizer, drone, monitor, lighting pack, and power kit is
                  bench-inspected by our studio team. Add units to your procurement bag or jump
                  directly to Amazon Prime, B&H Photo, and Adorama.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById('store-grid-anchor')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Shop All Hardware ({equipmentList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBagOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    View Gear Bag ({totalBagCount})
                  </button>
                </div>
              </div>
              <div className="lg:col-span-6 min-h-[220px] lg:min-h-[280px] bg-zinc-900">
                <EquipmentImage
                  src="/src/assets/images/hero_studio_vault_1795715870285.jpg"
                  alt="FrameLocker cinema camera and lens showcase"
                  category="Featured Collection"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Storefront Search, Category & Sort Toolbar */}
            <div id="store-grid-anchor" className="bg-white border border-zinc-200 rounded-xl p-4 space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-5 relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="catalog-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products, brands, or SKU..."
                    aria-label="Search products"
                    className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  />
                </div>

                <div className="lg:col-span-3">
                  <select
                    aria-label="Sort products"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as 'featured' | 'price_asc' | 'price_desc' | 'name'
                      )
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-600"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="name">Name: A to Z</option>
                  </select>
                </div>

                <div className="lg:col-span-4 flex flex-wrap items-center justify-between lg:justify-end gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={onlyAvailableForDates}
                      onChange={(e) => setOnlyAvailableForDates(e.target.checked)}
                      className="rounded border-zinc-300 text-zinc-900 focus:ring-amber-600"
                    />
                    <span>In Stock Only</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowDateCheck((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 whitespace-nowrap"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    {showDateCheck ? 'Hide Shoot Dates' : 'Check Shoot Dates'}
                  </button>
                </div>
              </div>

              {showDateCheck && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-zinc-100 items-end">
                  <div>
                    <label
                      htmlFor="filter-start"
                      className="block text-xs font-semibold text-zinc-700 mb-1"
                    >
                      Shoot Pickup Date
                    </label>
                    <input
                      id="filter-start"
                      type="date"
                      value={filterStartDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilterStartDate(val);
                        if (!filterEndDate || val > filterEndDate) {
                          setFilterEndDate(val);
                        }
                      }}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg text-zinc-900"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="filter-end"
                      className="block text-xs font-semibold text-zinc-700 mb-1"
                    >
                      Shoot Return Date
                    </label>
                    <input
                      id="filter-end"
                      type="date"
                      value={filterEndDate}
                      min={filterStartDate}
                      onChange={(e) => setFilterEndDate(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg text-zinc-900"
                    />
                  </div>
                  <div className="flex items-center gap-3 pb-1">
                    {(filterStartDate || filterEndDate) && (
                      <button
                        type="button"
                        onClick={() => {
                          setFilterStartDate('');
                          setFilterEndDate('');
                        }}
                        className="text-xs text-zinc-600 hover:text-zinc-900 underline"
                      >
                        Clear shoot dates
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pt-2 border-t border-zinc-100">
                <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                  {CATEGORIES.map((category) => {
                    const active = selectedCategory === category;
                    const count = categoryCounts[category] || 0;
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setSelectedCategory(category)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-zinc-900 text-white'
                            : 'bg-stone-100 text-zinc-700 hover:bg-zinc-200'
                        }`}
                      >
                        {category}{' '}
                        <span
                          className={`font-mono tabular-nums ${
                            active ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleExportInventory}
                  disabled={loadingData || filteredEquipment.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 self-start"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export Inventory</span>
                </button>
              </div>
            </div>

            {loadingData ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="bg-white border border-zinc-200 rounded-xl h-96 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredEquipment.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center space-y-3">
                <p className="text-sm font-semibold text-zinc-900">
                  No studio products match your current filters.
                </p>
                <p className="text-xs text-zinc-500">
                  Try adjusting your search query or resetting category filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                    setFilterStartDate('');
                    setFilterEndDate('');
                    setOnlyAvailableForDates(false);
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
                  <span className="font-mono tabular-nums">
                    Showing {(safeCatalogPage - 1) * CATALOG_PAGE_SIZE + 1}–
                    {Math.min(
                      safeCatalogPage * CATALOG_PAGE_SIZE,
                      filteredEquipment.length
                    )}{' '}
                    of {filteredEquipment.length} studio products
                  </span>
                  {totalCatalogPages > 1 && (
                    <span className="font-mono tabular-nums text-zinc-500">
                      Page {safeCatalogPage} of {totalCatalogPages}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {paginatedEquipment.map((item) => {
                    const isCompared = compareIds.includes(item.id);
                    const compareDisabled = !isCompared && compareIds.length >= 3;
                    return (
                      <EquipmentCard
                        key={item.id}
                        item={item}
                        filterStartDate={filterStartDate}
                        filterEndDate={filterEndDate}
                        todayIso={todayIso}
                        affiliatePrograms={affiliatePrograms}
                        isCompared={isCompared}
                        compareDisabled={compareDisabled}
                        onToggleCompare={toggleCompareItem}
                        onTrackAffiliateClick={trackAffiliateClick}
                        onAddToBag={addToBag}
                        onReserve={(target) => openReserveFor(target)}
                        onInspect={(target) => setDetailTarget(target)}
                      />
                    );
                  })}
                </div>

                {totalCatalogPages > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-zinc-200">
                    <span className="text-xs text-zinc-500 font-mono tabular-nums">
                      Page {safeCatalogPage} of {totalCatalogPages} · {filteredEquipment.length}{' '}
                      matching items
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safeCatalogPage <= 1}
                        onClick={() => {
                          setCatalogPage((p) => Math.max(1, p - 1));
                          document
                            .getElementById('store-grid-anchor')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={safeCatalogPage >= totalCatalogPages}
                        onClick={() => {
                          setCatalogPage((p) => Math.min(totalCatalogPages, p + 1));
                          document
                            .getElementById('store-grid-anchor')
                            ?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        Next Page
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {compareItems.length > 0 && (
              <div className="sticky bottom-4 z-20 bg-white border border-zinc-300 rounded-xl px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-900 shrink-0">
                    <Scale className="w-4 h-4 text-amber-700" />
                    <span className="font-mono tabular-nums">
                      Compare ({compareItems.length}/3)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-700 min-w-0">
                    {compareItems.map((item, idx) => (
                      <span
                        key={item.id}
                        className="inline-flex items-center gap-1.5 min-w-0"
                      >
                        {idx > 0 && (
                          <span className="text-zinc-300" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <span className="truncate max-w-[180px] font-medium text-zinc-900">
                          {item.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCompareItem(item.id)}
                          aria-label={`Remove ${item.name} from comparison`}
                          className="p-0.5 text-zinc-400 hover:text-red-700"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                    {compareItems.length === 1 && (
                      <span className="text-zinc-500">
                        (Select 1–2 more items to compare)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setCompareIds([]);
                      setCompareOpen(false);
                    }}
                    className="text-xs font-medium text-zinc-600 hover:text-zinc-900 whitespace-nowrap"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={compareItems.length < 2}
                    onClick={() => setCompareOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    Compare Side-by-Side ({compareItems.length})
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* AFFILIATE PROGRAMS & COMMISSION CONFIRMATION */}
        {activeTab === 'affiliates' && (
          <AffiliatesView
            programs={affiliatePrograms}
            conversions={affiliateConversions}
            reservations={reservations}
            todayIso={todayIso}
            isAdmin={dbUser?.role === 'admin'}
            onRefresh={fetchAllData}
            onToast={showToast}
          />
        )}

        {/* BOOKINGS & MY GEAR VIEWS */}
        {(activeTab === 'bookings' || activeTab === 'my_gear') && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-1 p-1 bg-white border border-zinc-200 rounded-lg overflow-x-auto">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'checked_out', label: 'Checked Out' },
                  { key: 'confirmed', label: 'Upcoming' },
                  { key: 'returned', label: 'Returned' },
                  { key: 'cancelled', label: 'Cancelled' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setBookingStatusFilter(tab.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      bookingStatusFilter === tab.key
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => openReserveFor(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                <Calendar className="w-3.5 h-3.5" />
                New Booking
              </button>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              {loadingData ? (
                <div className="p-8 text-xs text-zinc-500">Loading reservations...</div>
              ) : filteredReservations.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <p className="text-sm font-semibold text-zinc-900">
                    No reservations found in this view.
                  </p>
                  <button
                    type="button"
                    onClick={() => openReserveFor(null)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800"
                  >
                    Reserve Equipment
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-stone-50 text-xs font-semibold text-zinc-600">
                        <th className="py-3 px-4">Equipment</th>
                        <th className="py-3 px-4">Project & Location</th>
                        <th className="py-3 px-4">Team Member</th>
                        <th className="py-3 px-4">Date Range</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-sm">
                      {filteredReservations.map((booking) => {
                        const isBusy = busyActionId === booking.id;
                        const canCancel =
                          booking.status === 'confirmed' &&
                          dbUser &&
                          (booking.userId === dbUser.id || dbUser.role === 'admin');

                        return (
                          <tr key={booking.id} className="hover:bg-stone-50/70">
                            <td className="py-3.5 px-4">
                              <div className="font-mono text-xs font-semibold text-zinc-900">
                                {booking.assetTag}
                              </div>
                              <div className="text-xs text-zinc-600 mt-0.5">
                                {booking.equipmentName}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="text-xs font-semibold text-zinc-900">
                                {booking.projectTitle}
                              </div>
                              <div className="text-xs text-zinc-500 mt-0.5">
                                {booking.shootLocation}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-zinc-700">
                              <div>{booking.memberName}</div>
                              <div className="text-zinc-500">{booking.memberEmail}</div>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-zinc-800 whitespace-nowrap">
                              {booking.startDate} to {booking.endDate}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-medium whitespace-nowrap">
                              {booking.status === 'checked_out' && (
                                <span className="text-amber-700">Checked Out</span>
                              )}
                              {booking.status === 'confirmed' && (
                                <span className="text-zinc-900">Confirmed</span>
                              )}
                              {booking.status === 'returned' && (
                                <span className="text-emerald-700">Returned</span>
                              )}
                              {booking.status === 'cancelled' && (
                                <span className="text-zinc-400">Cancelled</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                {booking.status === 'confirmed' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleCheckOut(booking)}
                                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap"
                                  >
                                    Check Out
                                  </button>
                                )}
                                {(booking.status === 'checked_out' ||
                                  booking.status === 'confirmed') && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setCheckInTarget(booking)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap"
                                  >
                                    <ClipboardCheck className="w-3.5 h-3.5" />
                                    Check In & Log
                                  </button>
                                )}
                                {canCancel && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleCancelBooking(booking)}
                                    className="px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:text-red-700 disabled:opacity-50 whitespace-nowrap"
                                  >
                                    Cancel
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* CONDITION LOG LEDGER */}
        {activeTab === 'condition_log' && (
          <section className="space-y-6">
            {/* Automated Quarterly Service Alerts Panel */}
            {serviceAlerts.length > 0 && (
              <div className="bg-white border border-red-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 bg-red-50/60 border-b border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
                    <div>
                      <h2 className="text-sm font-semibold text-red-950">
                        {dbUser?.role === 'admin'
                          ? 'Admin Maintenance Alerts · Repeat Quarterly Incidents'
                          : 'Equipment Service Alerts · Repeat Quarterly Incidents'}
                      </h2>
                      <p className="text-xs text-red-800 mt-0.5">
                        Automatically flagged when an asset accumulates 3 or more &ldquo;Needs
                        Service&rdquo; or flagged issue logs within a single calendar quarter.
                      </p>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-red-900 shrink-0">
                    {serviceAlerts.length} active{' '}
                    {serviceAlerts.length === 1 ? 'alert' : 'alerts'}
                  </span>
                </div>

                <ul className="divide-y divide-zinc-100">
                  {serviceAlerts.map((alert) => {
                    const matchedEquipment = equipmentList.find(
                      (e) => e.id === alert.equipmentId
                    );
                    const isBusy = busyActionId === alert.equipmentId;
                    const needsAction = alert.operationalStatus !== 'maintenance';

                    return (
                      <li
                        key={`${alert.equipmentId}-${alert.quarterKey}`}
                        className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-stone-50/70"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                            <span className="font-mono font-semibold text-zinc-900">
                              {alert.assetTag}
                            </span>
                            <span className="text-zinc-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-semibold text-zinc-900">
                              {alert.equipmentName}
                            </span>
                            <span className="text-zinc-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-red-700">
                              {alert.quarter}: {alert.incidentCount} incidents
                            </span>
                            <span className="text-zinc-500 tabular-nums">
                              ({alert.needsServiceCount} Needs Service · {alert.flaggedCount}{' '}
                              Flagged)
                            </span>
                            <span className="text-zinc-300" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`font-medium ${
                                alert.operationalStatus === 'maintenance'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                              }`}
                            >
                              {alert.operationalStatus === 'maintenance'
                                ? 'In Maintenance Bench'
                                : 'Currently Available (Hold Recommended)'}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 line-clamp-1">
                            Latest note: {alert.latestNotes}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAlertEquipmentId(alert.equipmentId);
                              setLogFilterMode('alerted_assets');
                            }}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 whitespace-nowrap"
                          >
                            Filter Ledger
                          </button>

                          {matchedEquipment && (
                            <button
                              type="button"
                              onClick={() => setDetailTarget(matchedEquipment)}
                              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50 whitespace-nowrap"
                            >
                              Inspect Kit
                            </button>
                          )}

                          {dbUser?.role === 'admin' && needsAction && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleMoveToMaintenance(alert.equipmentId, alert.assetTag)
                              }
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50 whitespace-nowrap"
                            >
                              {isBusy ? 'Updating...' : 'Move to Maintenance'}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAlertEquipmentId(null);
                    setLogFilterMode('all');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    logFilterMode === 'all' && selectedAlertEquipmentId === null
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  All Condition Entries
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAlertEquipmentId(null);
                    setLogFilterMode('flagged_entries');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    logFilterMode === 'flagged_entries' && selectedAlertEquipmentId === null
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  Flagged &amp; Service Issues
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAlertEquipmentId(null);
                    setLogFilterMode('alerted_assets');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    logFilterMode === 'alerted_assets' && selectedAlertEquipmentId === null
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  <span className="font-mono tabular-nums">
                    3+ Quarterly Alerts ({alertedEquipmentMap.size})
                  </span>
                </button>
              </div>

              {selectedAlertEquipmentId !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAlertEquipmentId(null);
                    setLogFilterMode('all');
                  }}
                  className="text-xs font-medium text-amber-800 hover:underline whitespace-nowrap"
                >
                  Clear asset filter
                </button>
              )}
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              {loadingData ? (
                <div className="p-8 text-xs text-zinc-500">Loading condition ledger...</div>
              ) : filteredLogs.length === 0 ? (
                <div className="p-12 text-center text-sm text-zinc-600">
                  No condition inspection entries match this filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-stone-50 text-xs font-semibold text-zinc-600">
                        <th className="py-3 px-4">Asset</th>
                        <th className="py-3 px-4">Event &amp; Grade</th>
                        <th className="py-3 px-4">Inspection Notes</th>
                        <th className="py-3 px-4">Inspector</th>
                        <th className="py-3 px-4 text-right">Logged</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-xs">
                      {filteredLogs.map((log) => {
                        const assetAlerts = alertedEquipmentMap.get(log.equipmentId);
                        const topAlert = assetAlerts?.[0];

                        return (
                          <tr key={log.id} className="hover:bg-stone-50/70 align-top">
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-mono font-semibold text-zinc-900">
                                {log.assetTag}
                              </div>
                              <div className="text-zinc-500 mt-0.5">{log.equipmentName}</div>
                              {topAlert && (
                                <div className="inline-flex items-center gap-1 mt-1 font-semibold text-red-700">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span className="font-mono tabular-nums">
                                    Alert: {topAlert.incidentCount} in {topAlert.quarter}
                                  </span>
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-semibold text-zinc-900 capitalize">
                                {log.eventType.replace('_', ' ')}
                              </div>
                              <div
                                className={`mt-0.5 font-medium ${
                                  log.issueFlagged || log.conditionGrade === 'Needs Service'
                                    ? 'text-red-700'
                                    : 'text-zinc-600'
                                }`}
                              >
                                {log.conditionGrade}
                                {log.issueFlagged ? ' · Flagged' : ''}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-md space-y-1">
                              <p className="text-zinc-800 leading-relaxed">{log.notes}</p>
                              {log.checklistSummary && (
                                <p className="text-zinc-500">{log.checklistSummary}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap text-zinc-700">
                              {log.loggedByName}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-500 whitespace-nowrap">
                              {new Date(log.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-zinc-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-6 py-5 space-y-3 text-xs text-zinc-500">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BrandLogo size="sm" />
              <span className="text-zinc-300" aria-hidden="true">
                ·
              </span>
              <span>Authorized Pro Cinema &amp; Production Hardware</span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('catalog')}
                className="hover:text-zinc-900"
              >
                Store
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('affiliates')}
                className="hover:text-zinc-900"
              >
                Affiliates
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('bookings')}
                className="hover:text-zinc-900"
              >
                Studio Bookings
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('condition_log')}
                className="hover:text-zinc-900"
              >
                Condition Log
              </button>
            </div>
          </div>
          {hasActiveAffiliates && (
            <p className="text-[11px] text-zinc-400 border-t border-zinc-100 pt-2.5 text-center sm:text-left">
              Affiliate Disclosure: As an Amazon Associate and authorized retail partner,
              FrameLocker may earn a small commission from qualifying purchases made through
              outbound retailer links at no extra cost to you.
            </p>
          )}
        </div>
      </footer>

      {/* Modals & Drawers */}
      <GearBagDrawer
        open={bagOpen}
        items={bagItems}
        affiliatePrograms={affiliatePrograms}
        onTrackAffiliateClick={trackAffiliateClick}
        onClose={() => setBagOpen(false)}
        onUpdateQuantity={updateBagQuantity}
        onRemoveItem={removeFromBag}
        onClearBag={() => setBagItems([])}
        onReserveItem={(target) => openReserveFor(target)}
      />

      {reserveModalOpen && (
        <ReserveModal
          equipmentList={equipmentList}
          initialEquipment={reserveTarget}
          defaultStartDate={filterStartDate}
          defaultEndDate={filterEndDate}
          todayIso={todayIso}
          onClose={() => {
            setReserveModalOpen(false);
            setReserveTarget(null);
          }}
          onReserved={async () => {
            await fetchAllData();
            showToast('Reservation confirmed without date conflicts.');
          }}
        />
      )}

      {detailTarget && (
        <EquipmentDetailModal
          item={detailTarget}
          affiliatePrograms={affiliatePrograms}
          onTrackAffiliateClick={trackAffiliateClick}
          onClose={() => setDetailTarget(null)}
          onAddToBag={addToBag}
          onReserve={(target) => openReserveFor(target)}
          onRefresh={fetchAllData}
        />
      )}

      {compareOpen && compareItems.length >= 2 && (
        <CompareModal
          items={compareItems}
          filterStartDate={filterStartDate}
          filterEndDate={filterEndDate}
          todayIso={todayIso}
          affiliatePrograms={affiliatePrograms}
          onTrackAffiliateClick={trackAffiliateClick}
          onRemoveItem={removeCompareItem}
          onAddToBag={addToBag}
          onReserve={(target) => openReserveFor(target)}
          onInspect={(target) => setDetailTarget(target)}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {checkInTarget && (
        <CheckInModal
          reservation={checkInTarget}
          onClose={() => setCheckInTarget(null)}
          onCheckedIn={async () => {
            await fetchAllData();
            showToast(`Check-in condition logged for ${checkInTarget.assetTag}.`);
          }}
        />
      )}

      {addGearOpen && (
        <AddEquipmentModal
          onClose={() => setAddGearOpen(false)}
          onCreated={async () => {
            await fetchAllData();
            showToast('New studio equipment cataloged.');
          }}
        />
      )}

      {gmailModalOpen && (
        <GmailDispatchModal
          onClose={() => setGmailModalOpen(false)}
          onSent={() => showToast('Email successfully sent via Gmail API.')}
        />
      )}
    </div>
  );
}

function AppRoot() {
  const { firebaseUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center text-sm text-zinc-600">
        Loading studio vault...
      </div>
    );
  }

  if (!firebaseUser) {
    return <SignInView />;
  }

  return <StudioWorkspace />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoot />
    </AuthProvider>
  );
}
