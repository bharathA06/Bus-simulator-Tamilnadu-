import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bus,
  Check,
  Disc,
  GitCompare,
  Lock,
  Search,
  ShoppingBag,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { BUS_LIVERIES, PAINT_PALETTE, WHEEL_STYLES, getBusDesignSpec } from '../game/constants';
import {
  BUS_SHOP_SPECS,
  PlayerProgress,
  UPGRADE_CATALOG,
  getCareerLevel,
} from '../game/gameStore';
import { BusCoachArtwork } from './BusCoachArtwork';

interface ShopScreenProps {
  progress: PlayerProgress;
  onBack: () => void;
  onOpenGarage: () => void;
  onBuyBus: (busId: string, price: number) => void;
  onBuyUpgrade: (upgradeId: string, price: number) => void;
}

type FleetCategory =
  | 'all'
  | 'mini'
  | 'town'
  | 'low_floor'
  | 'city'
  | 'mofussil'
  | 'express'
  | 'setc'
  | 'tnstc'
  | 'private'
  | 'luxury'
  | 'sleeper'
  | 'hill';

interface PendingPurchase {
  type: 'bus' | 'upgrade';
  id: string;
  title: string;
  subtitle: string;
  price: number;
}

function matchesBusCategory(busId: string, category: FleetCategory, isSleeper?: boolean): boolean {
  if (category === 'all') return true;
  if (category === 'mini') return busId === 'tnstc_mini_bus';
  if (category === 'town') return busId === 'tnstc_town_metro';
  if (category === 'low_floor') return busId === 'mtc_low_floor';
  if (category === 'city') {
    return busId === 'tnstc_ordinary' || busId === 'tnstc_town_metro' || busId === 'mtc_low_floor';
  }
  if (category === 'mofussil') return busId === 'tnstc_mofussil';
  if (category === 'express') {
    return busId === 'tnstc_express' || busId === 'tnstc_deluxe' || busId === 'setc_ultra_deluxe';
  }
  if (category === 'setc') return busId.startsWith('setc_');
  if (category === 'tnstc') return busId.startsWith('tnstc_') || busId === 'mtc_low_floor';
  if (category === 'private') return busId.startsWith('private_');
  if (category === 'luxury') return busId === 'private_luxury_volvo';
  if (category === 'hill') return busId === 'tnstc_nilgiri_hill';
  if (category === 'sleeper') {
    return Boolean(isSleeper) || busId === 'setc_ac_sleeper' || busId === 'private_semi_sleeper';
  }
  return true;
}

export function ShopScreen({
  progress,
  onBack,
  onOpenGarage,
  onBuyBus,
  onBuyUpgrade,
}: ShopScreenProps) {
  const [tab, setTab] = useState<'buses' | 'upgrades'>('buses');
  const [category, setCategory] = useState<FleetCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBusId, setSelectedBusId] = useState<string>(progress.selectedBusId || BUS_LIVERIES[0].id);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareBusId, setCompareBusId] = useState<string>(
    BUS_LIVERIES[BUS_LIVERIES.length - 1].id
  );
  const [previewPaintId, setPreviewPaintId] = useState<string | null>(null);
  const [previewWheelId, setPreviewWheelId] = useState<'steel' | 'chrome' | 'gold' | null>(null);
  const [purchaseBanner, setPurchaseBanner] = useState<string | null>(null);
  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchase | null>(null);

  useEffect(() => {
    if (!purchaseBanner) return;
    const timer = window.setTimeout(() => setPurchaseBanner(null), 3200);
    return () => window.clearTimeout(timer);
  }, [purchaseBanner]);

  const levelInfo = getCareerLevel(progress.xp);
  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredBuses = useMemo(() => {
    return BUS_LIVERIES.filter((b) => {
      if (!matchesBusCategory(b.id, category, b.isSleeper)) return false;
      if (!normalizedSearch) return true;
      const spec = BUS_SHOP_SPECS.find((s) => s.liveryId === b.id);
      const haystack = `${b.name} ${b.busClass} ${b.ledEnglish} ${b.tagline} ${spec?.chassisModel || ''}`.toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [category, normalizedSearch]);

  const filteredUpgrades = useMemo(() => {
    if (!normalizedSearch) return UPGRADE_CATALOG;
    return UPGRADE_CATALOG.filter((u) =>
      `${u.name} ${u.category} ${u.description} ${u.statBoost}`.toLowerCase().includes(normalizedSearch)
    );
  }, [normalizedSearch]);

  const selectedBus = BUS_LIVERIES.find((b) => b.id === selectedBusId) || BUS_LIVERIES[0];
  const selectedSpec = BUS_SHOP_SPECS.find((s) => s.liveryId === selectedBus.id) || BUS_SHOP_SPECS[0];
  const selectedDesignSpec = getBusDesignSpec(selectedBus);
  const isSelectedOwned = progress.ownedBusIds.includes(selectedBus.id);
  const isSelectedLocked = levelInfo.level < selectedSpec.unlockLevel;
  const canAffordSelected = progress.money >= selectedSpec.price;

  const compareBus =
    BUS_LIVERIES.find((b) => b.id === compareBusId && b.id !== selectedBus.id) ||
    BUS_LIVERIES.find((b) => b.id !== selectedBus.id) ||
    BUS_LIVERIES[0];
  const compareSpec =
    BUS_SHOP_SPECS.find((s) => s.liveryId === compareBus.id) || BUS_SHOP_SPECS[0];
  const compareDesignSpec = getBusDesignSpec(compareBus);

  const statMeters = [
    {
      label: 'Power / Torque',
      value: `${selectedSpec.engineHp} HP · ${selectedSpec.torqueNm} Nm`,
      pct: Math.min(100, Math.round((selectedSpec.engineHp / 420) * 100)),
      barColor: 'bg-amber-400',
    },
    {
      label: 'Speed / Tank',
      value: `${selectedSpec.topSpeedKmh} km/h · ${selectedSpec.fuelCapacityLiters}L`,
      pct: Math.min(100, Math.round((selectedSpec.topSpeedKmh / 110) * 100)),
      barColor: 'bg-emerald-400',
    },
    {
      label: 'Pneumatic Brakes',
      value: `${selectedSpec.brakingScore}%`,
      pct: selectedSpec.brakingScore,
      barColor: 'bg-sky-400',
    },
    {
      label: 'Cabin Comfort',
      value: `${selectedSpec.seats} Seats · ${selectedSpec.comfortScore}%`,
      pct: selectedSpec.comfortScore,
      barColor: 'bg-orange-400',
    },
  ];

  const wheelStyleForLivery = (liveryId: string): 'steel' | 'chrome' | 'gold' =>
    liveryId === 'private_luxury_volvo'
      ? 'gold'
      : liveryId === 'setc_ultra_deluxe' || liveryId === 'setc_ac_sleeper'
        ? 'chrome'
        : 'steel';

  const activePreviewPaint = previewPaintId
    ? PAINT_PALETTE.find((p) => p.id === previewPaintId) || null
    : null;
  const activePreviewWheel = previewWheelId || wheelStyleForLivery(selectedBus.id);

  const handleConfirmPurchase = () => {
    if (!pendingPurchase) return;
    if (pendingPurchase.type === 'bus') {
      onBuyBus(pendingPurchase.id, pendingPurchase.price);
    } else {
      onBuyUpgrade(pendingPurchase.id, pendingPurchase.price);
    }
    setPurchaseBanner(`Acquired: ${pendingPurchase.title}`);
    setPendingPurchase(null);
  };

  return (
    <div className="fixed inset-0 h-[100dvh] z-30 bg-[#101114] text-[#F5F3ED] flex flex-col overflow-hidden select-none safe-area-screen">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pb-2 lg:pb-3 border-b border-[#C8A45B]/20 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="min-h-[36px] lg:min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#222329] hover:bg-[#2c2e36] border border-[#C8A45B]/25 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#C8A45B]" />
            Menu
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-xl lg:text-2xl tracking-wide leading-none text-[#F5F3ED] truncate">
              Tamil Nadu Fleet Dealership &amp; Parts
            </h1>
            <p className="text-[11px] text-[#A6A6A6] mt-0.5 truncate">
              Driver Level {levelInfo.level} · {progress.ownedBusIds.length}/{BUS_LIVERIES.length} Coaches Owned ·{' '}
              {progress.ownedUpgrades.length}/{UPGRADE_CATALOG.length} Upgrades Installed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3 py-1.5 rounded-xl sim-card border-emerald-500/30 text-xs lg:text-sm font-mono font-bold text-emerald-400 tabular-nums">
            ₹{progress.money.toLocaleString('en-IN')}
          </div>
          <button
            onClick={onOpenGarage}
            className="min-h-[36px] lg:min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl aaa-panel hover:border-amber-400/40 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-4 h-4 text-amber-400" />
            Garage
          </button>
        </div>
      </header>

      {/* Segmented Showroom / Parts Switcher + Live Search + Fleet Category Filter */}
      <div className="pt-2 lg:pt-3 pb-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl aaa-panel shrink-0">
            <button
              onClick={() => setTab('buses')}
              className={`min-h-[32px] lg:min-h-[36px] inline-flex items-center gap-1.5 px-3 lg:px-3.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'buses' ? 'sim-btn-amber' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Bus className="w-3.5 h-3.5" />
              Coaches ({BUS_LIVERIES.length})
            </button>
            <button
              onClick={() => setTab('upgrades')}
              className={`min-h-[32px] lg:min-h-[36px] inline-flex items-center gap-1.5 px-3 lg:px-3.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'upgrades' ? 'sim-btn-amber' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Parts ({UPGRADE_CATALOG.length})
            </button>
          </div>

          <div className="relative w-36 sm:w-48 lg:w-56 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tab === 'buses' ? 'Search coach...' : 'Search parts...'}
              className="w-full min-h-[34px] lg:min-h-[38px] pl-8 pr-7 py-1 rounded-xl sim-card text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {tab === 'buses' ? (
          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'mini', label: 'Mini Shuttle' },
                { id: 'town', label: 'Town City' },
                { id: 'low_floor', label: 'Low-Floor AC' },
                { id: 'city', label: 'City' },
                { id: 'mofussil', label: 'Mofussil' },
                { id: 'express', label: 'Express' },
                { id: 'setc', label: 'SETC' },
                { id: 'tnstc', label: 'TNSTC' },
                { id: 'private', label: 'Private' },
                { id: 'luxury', label: 'Luxury' },
                { id: 'sleeper', label: 'Sleeper' },
                { id: 'hill', label: 'Nilgiri Hill' },
              ] as { id: FleetCategory; label: string }[]
            ).map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  category === cat.id
                    ? 'bg-[#C8A45B]/20 border-[#C8A45B] text-[#F5F3ED]'
                    : 'sim-card text-[#A6A6A6] hover:text-[#F5F3ED]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="hidden sm:inline text-xs text-slate-400">
            Installed parts boost torque, braking, wet grip &amp; fare earnings
          </span>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {tab === 'buses' ? (
          <div className="h-full grid grid-cols-12 gap-2.5 lg:gap-4 min-h-0">
            {/* Left List: Fleet Selector */}
            <div className="col-span-5 lg:col-span-4 h-full overflow-y-auto pr-1 space-y-1.5">
              {filteredBuses.length === 0 ? (
                <div className="p-4 rounded-xl aaa-panel text-center text-xs text-slate-400">
                  No coaches matched your search/filter.
                </div>
              ) : (
                filteredBuses.map((bus) => {
                  const spec = BUS_SHOP_SPECS.find((s) => s.liveryId === bus.id) || BUS_SHOP_SPECS[0];
                  const owned = progress.ownedBusIds.includes(bus.id);
                  const locked = levelInfo.level < spec.unlockLevel;
                  const active = selectedBus.id === bus.id;

                  return (
                    <button
                      key={bus.id}
                      onClick={() => {
                        setSelectedBusId(bus.id);
                        setPreviewPaintId(null);
                        setPreviewWheelId(null);
                      }}
                      className={`w-full rounded-xl border p-2 lg:p-2.5 text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                        active
                          ? 'bg-[#222329] border-[#C8A45B] shadow-md'
                          : 'sim-card hover:border-[#C8A45B]/40'
                      }`}
                    >
                      <div className="w-20 lg:w-24 shrink-0 rounded-lg bg-[#0b0e14] p-1 border border-[#C8A45B]/20">
                        <BusCoachArtwork livery={bus} compact />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs lg:text-sm font-bold text-white truncate">{bus.name}</div>
                        <div className="text-[10px] lg:text-[11px] text-slate-400 truncate mt-0.5">
                          {bus.busClass} · {spec.engineHp} HP
                        </div>
                        <div className="text-[11px] font-mono tabular-nums mt-1">
                          {owned ? (
                            <span className="text-emerald-400 font-bold">Owned</span>
                          ) : locked ? (
                            <span className="text-amber-300/90">Unlock Lvl {spec.unlockLevel}</span>
                          ) : (
                            <span className="text-amber-400 font-bold">₹{spec.price.toLocaleString('en-IN')}</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Stage: Selected Coach Showroom */}
            <div className="col-span-7 lg:col-span-8 h-full rounded-2xl aaa-panel p-3 lg:p-5 flex flex-col justify-between overflow-hidden relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(200,164,91,0.16),transparent_68%)]"
              />

              {/* Header Details */}
              <div className="relative flex items-start justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="text-[10px] lg:text-[11px] text-slate-400 truncate tabular-nums">
                    {selectedBus.busClass} · {selectedDesignSpec.chassisTag} · {selectedDesignSpec.axleConfig} ·{' '}
                    {selectedSpec.lengthMeters}m · {(selectedSpec.weightKg / 1000).toFixed(1)}T
                  </div>
                  <h2 className="font-heading text-xl short:text-lg lg:text-4xl tracking-wide text-white leading-tight truncate mt-0.5">
                    {selectedBus.name}
                  </h2>
                  <p className="text-[11px] lg:text-xs text-slate-300 line-clamp-1">
                    {selectedDesignSpec.seatingLayoutLabel} · {selectedBus.tagline}
                  </p>
                </div>

                <div className="flex items-start gap-2.5 shrink-0">
                  <button
                    onClick={() => {
                      const fallback =
                        BUS_LIVERIES.find((b) => b.id !== selectedBus.id)?.id || BUS_LIVERIES[0].id;
                      if (compareBusId === selectedBus.id) setCompareBusId(fallback);
                      setCompareOpen(true);
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-xl sim-card hover:border-amber-400/40 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer text-amber-300"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    Compare
                  </button>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">Dealership Price</div>
                    <div className="text-lg lg:text-2xl font-mono font-black tabular-nums text-amber-400">
                      {isSelectedOwned
                        ? 'In Fleet'
                        : selectedSpec.price === 0
                          ? 'Starter Free'
                          : `₹${selectedSpec.price.toLocaleString('en-IN')}`}
                    </div>
                  </div>
                </div>
              </div>

              {/* Hero Coach Side-Profile Stage */}
              <div className="relative my-1 lg:my-2 flex-1 min-h-0 flex flex-col items-center justify-between rounded-xl sim-card px-3 py-2 overflow-hidden">
                <div className="flex-1 min-h-0 w-full flex items-center justify-center">
                  <div className="w-full max-w-[420px] short:max-w-[270px]">
                    <BusCoachArtwork
                      livery={selectedBus}
                      bodyColorHex={activePreviewPaint?.bodyHex}
                      stripeColorHex={activePreviewPaint?.stripeHex}
                      registrationNumber={selectedBus.defaultReg}
                      wheelStyleId={activePreviewWheel}
                    />
                  </div>
                </div>

                {/* Live Paint & Rim Preview Strip */}
                <div className="w-full flex items-center justify-between gap-2 pt-1.5 border-t border-white/10 shrink-0">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    <button
                      onClick={() => setPreviewPaintId(null)}
                      className={`px-2 py-0.5 rounded-md text-[9px] font-bold border cursor-pointer shrink-0 ${
                        previewPaintId === null
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      Factory
                    </button>
                    {PAINT_PALETTE.slice(0, 6).map((p) => (
                      <button
                        key={p.id}
                        title={`Preview ${p.name}`}
                        onClick={() => setPreviewPaintId(p.id)}
                        className={`w-5 h-5 rounded-md border shrink-0 cursor-pointer transition-transform ${
                          previewPaintId === p.id ? 'border-amber-300 scale-110' : 'border-white/25 hover:scale-105'
                        }`}
                        style={{ backgroundColor: p.hex }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {WHEEL_STYLES.map((w) => (
                      <button
                        key={w.id}
                        onClick={() => setPreviewWheelId(w.id)}
                        className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold border flex items-center gap-0.5 cursor-pointer ${
                          activePreviewWheel === w.id
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Disc className="w-2.5 h-2.5" />
                        {w.id.slice(0, 3).toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Spec Comparison Bars + Action Bar */}
              <div className="relative space-y-2.5 lg:space-y-3 shrink-0">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-3">
                  {statMeters.map((m) => (
                    <div key={m.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] lg:text-[11px]">
                        <span className="text-slate-400 truncate">{m.label}</span>
                        <span className="font-mono font-bold text-white tabular-nums shrink-0">{m.value}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div className={`h-full ${m.barColor}`} style={{ width: `${m.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-400 truncate">
                    Route LED: <span className="text-amber-300 font-mono">{selectedBus.ledEnglish}</span> ·{' '}
                    <span className="font-tamil text-slate-300">{selectedBus.ledTamil}</span>
                  </div>

                  {isSelectedOwned ? (
                    <button
                      onClick={onOpenGarage}
                      className="min-h-[40px] px-4 py-2 rounded-xl sim-btn-amber text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      Owned · Customize in Garage
                    </button>
                  ) : isSelectedLocked ? (
                    <div className="min-h-[40px] px-4 py-2 rounded-xl sim-card text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                      <Lock className="w-4 h-4 text-amber-400" />
                      Requires Driver Level {selectedSpec.unlockLevel}
                    </div>
                  ) : (
                    <button
                      disabled={!canAffordSelected}
                      onClick={() =>
                        setPendingPurchase({
                          type: 'bus',
                          id: selectedBus.id,
                          title: selectedBus.name,
                          subtitle: `${selectedSpec.chassisModel} · ${selectedSpec.engineHp} HP · ${selectedSpec.seats} Seats`,
                          price: selectedSpec.price,
                        })
                      }
                      className={`min-h-[40px] px-5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-2 transition-colors shrink-0 whitespace-nowrap ${
                        canAffordSelected
                          ? 'sim-btn-amber cursor-pointer'
                          : 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <ShoppingBag className="w-4 h-4" />
                      {canAffordSelected
                        ? `Buy Coach — ₹${selectedSpec.price.toLocaleString('en-IN')}`
                        : `Need ₹${(selectedSpec.price - progress.money).toLocaleString('en-IN')} More`}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Workshop Parts Grid */
          <div className="h-full overflow-y-auto grid grid-cols-2 lg:grid-cols-3 gap-2.5 lg:gap-4 pr-1 content-start">
            {filteredUpgrades.map((u) => {
              const owned = progress.ownedUpgrades.includes(u.id);
              const canAfford = progress.money >= u.price;
              return (
                <div
                  key={u.id}
                  className={`rounded-2xl border p-3 lg:p-4 flex flex-col justify-between gap-2.5 ${
                    owned ? 'bg-amber-950/20 border-amber-400/40' : 'aaa-panel'
                  }`}
                >
                  <div>
                    <div className="text-[11px] text-slate-400 capitalize">
                      {u.category} · <span className="text-amber-400 font-semibold">{u.statBoost}</span>
                    </div>
                    <h3 className="text-sm lg:text-base font-bold text-white mt-1 leading-snug">{u.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed line-clamp-2">{u.description}</p>
                  </div>

                  <div className="pt-2.5 border-t border-white/10">
                    {owned ? (
                      <div className="w-full min-h-[38px] rounded-xl bg-emerald-600/18 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                        <Check className="w-4 h-4" />
                        Installed in Workshop
                      </div>
                    ) : (
                      <button
                        disabled={!canAfford}
                        onClick={() =>
                          setPendingPurchase({
                            type: 'upgrade',
                            id: u.id,
                            title: u.name,
                            subtitle: `${u.category.toUpperCase()} · ${u.statBoost}`,
                            price: u.price,
                          })
                        }
                        className={`w-full min-h-[38px] rounded-xl text-xs font-black transition-colors ${
                          canAfford
                            ? 'sim-btn-amber cursor-pointer'
                            : 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {canAfford
                          ? `Install Part — ₹${u.price.toLocaleString('en-IN')}`
                          : `₹${u.price.toLocaleString('en-IN')} Required`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2-Coach Side-by-Side Comparison Modal */}
      {compareOpen && (
        <div className="fixed inset-0 z-50 bg-[#070a10]/90 flex items-center justify-center safe-area-screen p-3">
          <div className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl aaa-panel shadow-2xl">
            <div className="px-4 py-2.5 bg-[#191A1F] border-b border-[#C8A45B]/20 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitCompare className="w-4 h-4 text-[#C8A45B]" />
                <h3 className="text-sm font-black text-[#F5F3ED]">Side-by-Side Coach Comparison</h3>
              </div>
              <button
                onClick={() => setCompareOpen(false)}
                className="min-h-[32px] min-w-[32px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 lg:p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 rounded-xl sim-card border-amber-400/40">
                  <div className="text-[10px] font-mono uppercase text-amber-300">Selected Coach</div>
                  <div className="text-xs lg:text-sm font-bold text-white truncate">{selectedBus.name}</div>
                  <div className="mt-1.5 max-w-[170px] mx-auto">
                    <BusCoachArtwork livery={selectedBus} compact />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl sim-card border-sky-400/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase text-sky-300">Compare Against</span>
                    <select
                      value={compareBus.id}
                      onChange={(e) => setCompareBusId(e.target.value)}
                      className="bg-[#0b0e14] border border-white/15 rounded-lg px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer"
                    >
                      {BUS_LIVERIES.filter((b) => b.id !== selectedBus.id).map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mt-2 max-w-[170px] mx-auto">
                    <BusCoachArtwork livery={compareBus} compact />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 overflow-hidden text-xs">
                {[
                  { label: 'Architecture', a: `${selectedDesignSpec.axleConfig}`, b: `${compareDesignSpec.axleConfig}`, diff: 0 },
                  { label: 'Cabin Layout', a: `${selectedDesignSpec.seatingLayoutLabel}`, b: `${compareDesignSpec.seatingLayoutLabel}`, diff: 0 },
                  { label: 'Engine Output', a: `${selectedSpec.engineHp} HP`, b: `${compareSpec.engineHp} HP`, diff: selectedSpec.engineHp - compareSpec.engineHp },
                  { label: 'Peak Torque', a: `${selectedSpec.torqueNm} Nm`, b: `${compareSpec.torqueNm} Nm`, diff: selectedSpec.torqueNm - compareSpec.torqueNm },
                  { label: 'Top Speed', a: `${selectedSpec.topSpeedKmh} km/h`, b: `${compareSpec.topSpeedKmh} km/h`, diff: selectedSpec.topSpeedKmh - compareSpec.topSpeedKmh },
                  { label: 'Diesel Tank', a: `${selectedSpec.fuelCapacityLiters} L`, b: `${compareSpec.fuelCapacityLiters} L`, diff: selectedSpec.fuelCapacityLiters - compareSpec.fuelCapacityLiters },
                  { label: 'Air Brakes', a: `${selectedSpec.brakingScore}%`, b: `${compareSpec.brakingScore}%`, diff: selectedSpec.brakingScore - compareSpec.brakingScore },
                  { label: 'Comfort / Seats', a: `${selectedSpec.comfortScore}% (${selectedSpec.seats})`, b: `${compareSpec.comfortScore}% (${compareSpec.seats})`, diff: selectedSpec.comfortScore - compareSpec.comfortScore },
                  { label: 'Dimensions', a: `${selectedSpec.lengthMeters}m · ${(selectedSpec.weightKg / 1000).toFixed(1)}T`, b: `${compareSpec.lengthMeters}m · ${(compareSpec.weightKg / 1000).toFixed(1)}T`, diff: 0 },
                  { label: 'Price', a: `₹${selectedSpec.price.toLocaleString('en-IN')}`, b: `₹${compareSpec.price.toLocaleString('en-IN')}`, diff: 0 },
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-3 px-3 py-1.5 border-b border-white/8 last:border-b-0 odd:bg-white/3 font-mono tabular-nums">
                    <span className={row.diff > 0 ? 'text-emerald-400 font-bold' : 'text-white'}>{row.a}</span>
                    <span className="text-center font-sans text-slate-400">{row.label}</span>
                    <span className={`text-right ${row.diff < 0 ? 'text-emerald-400 font-bold' : 'text-white'}`}>{row.b}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Purchase Confirmation Modal */}
      {pendingPurchase && (
        <div className="fixed inset-0 z-50 bg-[#070a10]/90 flex items-center justify-center safe-area-screen p-4">
          <div className="w-full max-w-md rounded-2xl aaa-panel border-amber-400/40 shadow-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400">
                  Confirm Dealership Purchase
                </div>
                <h3 className="text-base font-black text-white mt-0.5">{pendingPurchase.title}</h3>
                <p className="text-xs text-slate-400 mt-0.5">{pendingPurchase.subtitle}</p>
              </div>
              <button
                onClick={() => setPendingPurchase(null)}
                className="min-h-[32px] min-w-[32px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl sim-card p-3 space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-slate-300">
                <span>Current Balance</span>
                <span>₹{progress.money.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-amber-400 font-bold">
                <span>Purchase Cost</span>
                <span>-₹{pendingPurchase.price.toLocaleString('en-IN')}</span>
              </div>
              <div className="pt-1.5 border-t border-white/10 flex justify-between text-emerald-400 font-bold">
                <span>Balance After</span>
                <span>₹{Math.max(0, progress.money - pendingPurchase.price).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setPendingPurchase(null)}
                className="min-h-[40px] rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmPurchase}
                className="min-h-[40px] rounded-xl sim-btn-amber text-xs font-black cursor-pointer"
              >
                Confirm Purchase
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GPU-Composited Purchase Feedback Banner */}
      <div
        className={`pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-50 transition-all duration-300 ${
          purchaseBanner ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
        }`}
        aria-live="polite"
      >
        {purchaseBanner && (
          <div className="px-4 py-2 rounded-xl sim-btn-amber text-xs font-black shadow-xl flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{purchaseBanner}</span>
          </div>
        )}
      </div>
    </div>
  );
}
