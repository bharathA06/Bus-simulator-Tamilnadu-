import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bus,
  Check,
  GitCompare,
  Lock,
  ShoppingBag,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { BUS_LIVERIES } from '../game/constants';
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

type FleetCategory = 'all' | 'govt' | 'express' | 'sleeper' | 'luxury';

interface PendingPurchase {
  type: 'bus' | 'upgrade';
  id: string;
  title: string;
  subtitle: string;
  price: number;
}

function getBusCategory(busId: string): Exclude<FleetCategory, 'all'> {
  if (busId === 'private_luxury_volvo') return 'luxury';
  if (busId === 'setc_ac_sleeper' || busId === 'private_semi_sleeper') return 'sleeper';
  if (busId === 'tnstc_express' || busId === 'setc_ultra_deluxe') return 'express';
  return 'govt';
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
  const [selectedBusId, setSelectedBusId] = useState<string>(progress.selectedBusId || BUS_LIVERIES[0].id);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareBusId, setCompareBusId] = useState<string>(
    BUS_LIVERIES[BUS_LIVERIES.length - 1].id
  );
  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchase | null>(null);

  const levelInfo = getCareerLevel(progress.xp);

  const filteredBuses = useMemo(() => {
    if (category === 'all') return BUS_LIVERIES;
    return BUS_LIVERIES.filter((b) => getBusCategory(b.id) === category);
  }, [category]);

  const selectedBus = BUS_LIVERIES.find((b) => b.id === selectedBusId) || BUS_LIVERIES[0];
  const selectedSpec = BUS_SHOP_SPECS.find((s) => s.liveryId === selectedBus.id) || BUS_SHOP_SPECS[0];
  const isSelectedOwned = progress.ownedBusIds.includes(selectedBus.id);
  const isSelectedLocked = levelInfo.level < selectedSpec.unlockLevel;
  const canAffordSelected = progress.money >= selectedSpec.price;

  const compareBus =
    BUS_LIVERIES.find((b) => b.id === compareBusId && b.id !== selectedBus.id) ||
    BUS_LIVERIES.find((b) => b.id !== selectedBus.id) ||
    BUS_LIVERIES[0];
  const compareSpec =
    BUS_SHOP_SPECS.find((s) => s.liveryId === compareBus.id) || BUS_SHOP_SPECS[0];

  const statMeters = [
    {
      label: 'Engine Output',
      value: `${selectedSpec.engineHp} HP`,
      pct: Math.min(100, Math.round((selectedSpec.engineHp / 420) * 100)),
      barColor: 'bg-amber-400',
    },
    {
      label: 'Top Speed',
      value: `${selectedSpec.topSpeedKmh} km/h`,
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
      barColor: 'bg-emerald-500',
    },
  ];

  const wheelStyleForLivery = (liveryId: string) =>
    liveryId === 'private_luxury_volvo'
      ? 'gold'
      : liveryId === 'setc_ultra_deluxe' || liveryId === 'setc_ac_sleeper'
        ? 'chrome'
        : 'steel';

  const handleConfirmPurchase = () => {
    if (!pendingPurchase) return;
    if (pendingPurchase.type === 'bus') {
      onBuyBus(pendingPurchase.id, pendingPurchase.price);
    } else {
      onBuyUpgrade(pendingPurchase.id, pendingPurchase.price);
    }
    setPendingPurchase(null);
  };

  return (
    <div className="fixed inset-0 h-[100dvh] z-30 bg-neutral-950/97 text-white flex flex-col overflow-hidden select-none safe-area-screen">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pb-2 lg:pb-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="min-h-[36px] lg:min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Menu
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-xl lg:text-2xl tracking-wide leading-none text-white truncate">
              Tamil Nadu Fleet Dealership &amp; Parts
            </h1>
            <p className="text-[11px] text-neutral-400 mt-0.5 truncate">
              Driver Level {levelInfo.level} · {progress.ownedBusIds.length}/{BUS_LIVERIES.length} Coaches Owned ·{' '}
              {progress.ownedUpgrades.length}/{UPGRADE_CATALOG.length} Upgrades Installed
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-neutral-900 border border-white/10 text-xs lg:text-sm font-mono font-bold text-emerald-400 tabular-nums">
            ₹{progress.money.toLocaleString('en-IN')}
          </div>
          <button
            onClick={onOpenGarage}
            className="min-h-[36px] lg:min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-4 h-4 text-sky-400" />
            Garage
          </button>
        </div>
      </header>

      {/* Segmented Showroom / Parts Switcher + Fleet Category Filter */}
      <div className="pt-2 lg:pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-neutral-900 border border-white/10">
          <button
            onClick={() => setTab('buses')}
            className={`min-h-[32px] lg:min-h-[36px] inline-flex items-center gap-1.5 px-3 lg:px-3.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'buses' ? 'bg-amber-500 text-neutral-950' : 'text-neutral-300 hover:text-white'
            }`}
          >
            <Bus className="w-3.5 h-3.5" />
            Coach Showroom ({BUS_LIVERIES.length})
          </button>
          <button
            onClick={() => setTab('upgrades')}
            className={`min-h-[32px] lg:min-h-[36px] inline-flex items-center gap-1.5 px-3 lg:px-3.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'upgrades' ? 'bg-emerald-600 text-white' : 'text-neutral-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Workshop Parts ({UPGRADE_CATALOG.length})
          </button>
        </div>

        {tab === 'buses' ? (
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'govt', label: 'Govt' },
                { id: 'express', label: 'Express' },
                { id: 'sleeper', label: 'Sleeper' },
                { id: 'luxury', label: 'Luxury' },
              ] as { id: FleetCategory; label: string }[]
            ).map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  category === cat.id
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-neutral-900 border-white/10 text-neutral-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="hidden sm:inline text-xs text-neutral-400">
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
              {filteredBuses.map((bus) => {
                const spec = BUS_SHOP_SPECS.find((s) => s.liveryId === bus.id) || BUS_SHOP_SPECS[0];
                const owned = progress.ownedBusIds.includes(bus.id);
                const locked = levelInfo.level < spec.unlockLevel;
                const active = selectedBus.id === bus.id;

                return (
                  <button
                    key={bus.id}
                    onClick={() => setSelectedBusId(bus.id)}
                    className={`w-full rounded-xl border p-2 lg:p-2.5 text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                      active
                        ? 'bg-neutral-900 border-amber-400/70 shadow-md'
                        : 'bg-neutral-900/55 border-white/8 hover:bg-neutral-900/90 hover:border-white/15'
                    }`}
                  >
                    <div className="w-20 lg:w-24 shrink-0 rounded-lg bg-neutral-950/90 p-1 border border-white/5">
                      <BusCoachArtwork livery={bus} compact />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs lg:text-sm font-bold text-white truncate">{bus.name}</div>
                      <div className="text-[10px] lg:text-[11px] text-neutral-400 truncate mt-0.5">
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
              })}
            </div>

            {/* Right Stage: Selected Coach Showroom */}
            <div className="col-span-7 lg:col-span-8 h-full rounded-2xl border border-white/10 bg-neutral-900/80 p-3 lg:p-5 flex flex-col justify-between overflow-hidden relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.12),transparent_68%)]"
              />

              {/* Header Details */}
              <div className="relative flex items-start justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="text-[10px] lg:text-[11px] text-neutral-400 truncate">
                    {selectedBus.busClass} · {selectedSpec.chassisModel} · {selectedSpec.lengthMeters}m ·{' '}
                    {(selectedSpec.weightKg / 1000).toFixed(1)}T
                  </div>
                  <h2 className="font-heading text-xl short:text-lg lg:text-4xl tracking-wide text-white leading-tight truncate mt-0.5">
                    {selectedBus.name}
                  </h2>
                  <p className="text-[11px] lg:text-xs text-neutral-300 line-clamp-1">{selectedBus.tagline}</p>
                </div>

                <div className="flex items-start gap-2.5 shrink-0">
                  <button
                    onClick={() => {
                      const fallback =
                        BUS_LIVERIES.find((b) => b.id !== selectedBus.id)?.id || BUS_LIVERIES[0].id;
                      if (compareBusId === selectedBus.id) setCompareBusId(fallback);
                      setCompareOpen(true);
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/18 border border-white/10 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer text-sky-300"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    Compare
                  </button>
                  <div className="text-right">
                    <div className="text-[10px] text-neutral-400 uppercase tracking-wider">Dealership Price</div>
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
              <div className="relative my-1 lg:my-2 flex-1 min-h-0 flex items-center justify-center rounded-xl bg-neutral-950/75 border border-white/8 px-4 py-2 overflow-hidden">
                <div className="w-full max-w-[440px] short:max-w-[290px]">
                  <BusCoachArtwork
                    livery={selectedBus}
                    registrationNumber={selectedBus.defaultReg}
                    wheelStyleId={wheelStyleForLivery(selectedBus.id)}
                  />
                </div>
              </div>

              {/* Spec Comparison Bars + Action Bar */}
              <div className="relative space-y-2.5 lg:space-y-3 shrink-0">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 lg:gap-3">
                  {statMeters.map((m) => (
                    <div key={m.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] lg:text-[11px]">
                        <span className="text-neutral-400 truncate">{m.label}</span>
                        <span className="font-mono font-bold text-white tabular-nums shrink-0">{m.value}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div className={`h-full ${m.barColor}`} style={{ width: `${m.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
                  <div className="text-[11px] text-neutral-400 truncate">
                    Route LED: <span className="text-amber-300 font-mono">{selectedBus.ledEnglish}</span> ·{' '}
                    <span className="font-tamil text-neutral-300">{selectedBus.ledTamil}</span>
                  </div>

                  {isSelectedOwned ? (
                    <button
                      onClick={onOpenGarage}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Check className="w-4 h-4" />
                      Owned · Customize in Garage
                    </button>
                  ) : isSelectedLocked ? (
                    <div className="min-h-[40px] px-4 py-2 rounded-xl bg-neutral-800 border border-white/10 text-neutral-300 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap">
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
                          ? 'bg-amber-500 hover:bg-amber-400 text-neutral-950 cursor-pointer shadow-lg'
                          : 'bg-white/5 border border-white/10 text-neutral-500 cursor-not-allowed'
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
            {UPGRADE_CATALOG.map((u) => {
              const owned = progress.ownedUpgrades.includes(u.id);
              const canAfford = progress.money >= u.price;
              return (
                <div
                  key={u.id}
                  className={`rounded-2xl border p-3 lg:p-4 flex flex-col justify-between gap-2.5 ${
                    owned ? 'bg-emerald-950/20 border-emerald-500/40' : 'bg-neutral-900/85 border-white/10'
                  }`}
                >
                  <div>
                    <div className="text-[11px] text-neutral-400 capitalize">
                      {u.category} · <span className="text-amber-400 font-semibold">{u.statBoost}</span>
                    </div>
                    <h3 className="text-sm lg:text-base font-bold text-white mt-1 leading-snug">{u.name}</h3>
                    <p className="text-xs text-neutral-400 mt-1 leading-relaxed line-clamp-2">{u.description}</p>
                  </div>

                  <div className="pt-2.5 border-t border-white/10">
                    {owned ? (
                      <div className="w-full min-h-[38px] rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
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
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-neutral-950 cursor-pointer'
                            : 'bg-white/5 border border-white/10 text-neutral-500 cursor-not-allowed'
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
        <div className="fixed inset-0 z-50 bg-neutral-950/90 flex items-center justify-center safe-area-screen p-3">
          <div className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl bg-neutral-900 border border-white/15 shadow-2xl">
            <div className="px-4 py-2.5 bg-neutral-950 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitCompare className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-black text-white">Side-by-Side Coach Comparison</h3>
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
                <div className="p-2.5 rounded-xl bg-neutral-950 border border-amber-400/40">
                  <div className="text-[10px] font-mono uppercase text-amber-300">Selected Coach</div>
                  <div className="text-xs lg:text-sm font-bold text-white truncate">{selectedBus.name}</div>
                  <div className="mt-1.5 max-w-[170px] mx-auto">
                    <BusCoachArtwork livery={selectedBus} compact />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-neutral-950 border border-sky-400/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase text-sky-300">Compare Against</span>
                    <select
                      value={compareBus.id}
                      onChange={(e) => setCompareBusId(e.target.value)}
                      className="bg-neutral-900 border border-white/15 rounded-lg px-2 py-0.5 text-[11px] font-bold text-white cursor-pointer"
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
                  { label: 'Engine Output', a: `${selectedSpec.engineHp} HP`, b: `${compareSpec.engineHp} HP`, diff: selectedSpec.engineHp - compareSpec.engineHp },
                  { label: 'Top Speed', a: `${selectedSpec.topSpeedKmh} km/h`, b: `${compareSpec.topSpeedKmh} km/h`, diff: selectedSpec.topSpeedKmh - compareSpec.topSpeedKmh },
                  { label: 'Air Brakes', a: `${selectedSpec.brakingScore}%`, b: `${compareSpec.brakingScore}%`, diff: selectedSpec.brakingScore - compareSpec.brakingScore },
                  { label: 'Comfort / Seats', a: `${selectedSpec.comfortScore}% (${selectedSpec.seats})`, b: `${compareSpec.comfortScore}% (${compareSpec.seats})`, diff: selectedSpec.comfortScore - compareSpec.comfortScore },
                  { label: 'Dimensions', a: `${selectedSpec.lengthMeters}m · ${(selectedSpec.weightKg / 1000).toFixed(1)}T`, b: `${compareSpec.lengthMeters}m · ${(compareSpec.weightKg / 1000).toFixed(1)}T`, diff: 0 },
                  { label: 'Price', a: `₹${selectedSpec.price.toLocaleString('en-IN')}`, b: `₹${compareSpec.price.toLocaleString('en-IN')}`, diff: 0 },
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-3 px-3 py-1.5 border-b border-white/8 last:border-b-0 odd:bg-white/3 font-mono tabular-nums">
                    <span className={row.diff > 0 ? 'text-emerald-400 font-bold' : 'text-white'}>{row.a}</span>
                    <span className="text-center font-sans text-neutral-400">{row.label}</span>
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
        <div className="fixed inset-0 z-50 bg-neutral-950/90 flex items-center justify-center safe-area-screen p-4">
          <div className="w-full max-w-md rounded-2xl bg-neutral-900 border border-amber-400/40 shadow-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-amber-400">
                  Confirm Dealership Purchase
                </div>
                <h3 className="text-base font-black text-white mt-0.5">{pendingPurchase.title}</h3>
                <p className="text-xs text-neutral-400 mt-0.5">{pendingPurchase.subtitle}</p>
              </div>
              <button
                onClick={() => setPendingPurchase(null)}
                className="min-h-[32px] min-w-[32px] rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-neutral-950 border border-white/10 p-3 space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-neutral-300">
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
                className="min-h-[40px] rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-black text-neutral-950 cursor-pointer"
              >
                Confirm Purchase
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
