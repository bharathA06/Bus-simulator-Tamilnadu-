import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bus,
  Check,
  Copy,
  LogOut,
  MessageSquare,
  Play,
  Plus,
  Radio,
  Send,
  Trophy,
  Users,
} from 'lucide-react';
import {
  BUS_LIVERIES,
  BUS_STOPS,
  ROUTES,
  RouteDefinition,
  TIME_OF_DAY_PRESETS,
  TimeOfDayId,
  WEATHER_PRESETS,
  WeatherId,
} from '../game/constants';
import { PlayerProgress } from '../game/gameStore';
import { ConvoyChatMessage, ConvoyPeerTelemetry, convoySync } from '../game/convoySync';

interface MultiplayerScreenProps {
  progress: PlayerProgress;
  onBack: () => void;
  onLaunchConvoy: (
    route: RouteDefinition,
    timeOfDay: TimeOfDayId,
    weather: WeatherId
  ) => void;
}

export function MultiplayerScreen({
  progress,
  onBack,
  onLaunchConvoy,
}: MultiplayerScreenProps) {
  const [roomCode, setRoomCode] = useState<string | null>(() => convoySync.getRoomCode());
  const [joinInput, setJoinInput] = useState('');
  const [peers, setPeers] = useState<ConvoyPeerTelemetry[]>(() => convoySync.getPeers());
  const [messages, setMessages] = useState<ConvoyChatMessage[]>(() => convoySync.getMessages());
  const [chatText, setChatText] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState(ROUTES[0].id);
  const [convoyTime, setConvoyTime] = useState<TimeOfDayId>(progress.settings.preferredTimeOfDay);
  const [convoyWeather, setConvoyWeather] = useState<WeatherId>(progress.settings.preferredWeather);
  const [copiedCode, setCopiedCode] = useState(false);

  const activeBus =
    BUS_LIVERIES.find((b) => b.id === progress.selectedBusId) || BUS_LIVERIES[0];
  const selectedRoute = ROUTES.find((r) => r.id === selectedRouteId) || ROUTES[0];

  useEffect(() => {
    const unsub = convoySync.subscribe(() => {
      setRoomCode(convoySync.getRoomCode());
      setPeers(convoySync.getPeers());
      setMessages(convoySync.getMessages());
    });
    return unsub;
  }, []);

  const originStop =
    BUS_STOPS.find((s) => s.id === selectedRoute.stops[0]) || BUS_STOPS[0];

  // Heartbeat while sitting in lobby so peer browser tabs see us
  useEffect(() => {
    if (!roomCode) return;
    const publish = () => {
      convoySync.publishTelemetry({
        driverName: progress.driverName,
        liveryId: activeBus.id,
        routeId: selectedRoute.id,
        x: originStop.x,
        z: originStop.z,
        heading: originStop.idealHeading,
        speedKmh: 0,
        activeStopName: `Staging: ${originStop.nameEn}`,
      });
    };
    publish();
    const id = window.setInterval(publish, 1500);
    return () => window.clearInterval(id);
  }, [roomCode, progress.driverName, activeBus.id, selectedRoute.id, originStop.x, originStop.z, originStop.idealHeading, originStop.nameEn]);

  const handleHost = () => {
    const code = convoySync.hostRoom();
    setRoomCode(code);
  };

  const handleJoin = () => {
    const cleaned = joinInput.trim().toUpperCase();
    if (!cleaned) return;
    convoySync.joinRoom(cleaned);
    setJoinInput('');
  };

  const handleSendChat = () => {
    if (!chatText.trim()) return;
    convoySync.sendChat(progress.driverName, chatText);
    setChatText('');
  };

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard?.writeText(roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  };

  // Show latest 4 messages so the radio log never overflows or scrolls
  const visibleMessages = messages.slice(-4);
  const visiblePeers = peers.slice(0, 3);
  const safetyScore = progress.driverStats?.safetyScore ?? 100;
  const leaderboardEntries = [
    {
      id: convoySync.selfPeerId,
      driverName: `${progress.driverName} (You)`,
      busName: activeBus.name,
      km: progress.totalKmDriven,
      trips: progress.completedRoutesCount,
      safety: safetyScore,
      liveSpeed: 0,
      isSelf: true,
    },
    ...peers.map((p) => ({
      id: p.peerId,
      driverName: p.driverName,
      busName: BUS_LIVERIES.find((b) => b.id === p.liveryId)?.name || 'Convoy Coach',
      km: 0,
      trips: 0,
      safety: 100,
      liveSpeed: Math.round(p.speedKmh),
      isSelf: false,
    })),
  ].sort((a, b) => b.liveSpeed - a.liveSpeed || b.trips - a.trips || b.km - a.km);

  return (
    <div className="fixed inset-0 h-[100dvh] z-30 bg-[#101318] text-[#F8FAFC] flex flex-col overflow-hidden select-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <header className="flex items-center justify-between gap-2 px-3 lg:px-5 py-1.5 lg:py-2.5 border-b border-[#168BFF]/25 bg-[#1B222C] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={onBack}
            className="min-h-[34px] lg:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#222B38] hover:bg-[#2c3747] border border-[#168BFF]/30 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#00D4E8]" />
            Menu
          </button>
          <div className="min-w-0">
            <h1 className="font-heading text-base lg:text-xl tracking-wide leading-none flex items-center gap-1.5 truncate">
              <Users className="w-4 h-4 text-[#00D4E8] shrink-0" />
              Live Browser-Tab Convoy Sync
            </h1>
            <p className="hidden lg:block text-[11px] text-[#94A3B8] truncate">
              Share room code with another browser tab on this device to drive side-by-side
            </p>
          </div>
        </div>

        {roomCode && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCopyCode}
              title="Copy Convoy Room Invite Code"
              className="px-2.5 lg:px-3 py-1 lg:py-1.5 rounded-xl bg-[#168BFF]/15 hover:bg-[#168BFF]/25 border border-[#00D4E8]/40 font-mono text-xs font-black text-[#00D4E8] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>ROOM: {roomCode}</span>
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => convoySync.leaveRoom()}
              className="min-h-[34px] lg:min-h-[38px] px-3 py-1 rounded-xl bg-red-600/20 hover:bg-red-600/35 border border-red-500/40 text-red-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Leave
            </button>
          </div>
        )}
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 lg:p-5 max-w-6xl w-full mx-auto grid grid-cols-12 gap-2.5 lg:gap-5 items-stretch">
        {/* Left: Room Connection & Active Drivers */}
        <div className="col-span-5 flex flex-col justify-between gap-2 lg:gap-2.5 min-h-0 overflow-hidden">
          {!roomCode ? (
            <div className="p-2.5 lg:p-4 rounded-2xl aaa-panel space-y-2">
              <h2 className="text-[11px] lg:text-xs font-black uppercase tracking-wider text-[#00D4E8]">
                Create or Join Convoy
              </h2>
              <button
                onClick={handleHost}
                className="w-full min-h-[36px] lg:min-h-[40px] rounded-xl sim-btn-amber text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Host Convoy Room
              </button>

              <div className="pt-1.5 lg:pt-2 border-t border-white/10 space-y-1">
                <label className="block text-[11px] font-bold text-slate-300">
                  Join Existing Code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                    placeholder="TN-4821"
                    className="flex-1 min-w-0 min-h-[34px] lg:min-h-[38px] px-2.5 rounded-xl bg-[#101318] border border-white/15 font-mono text-xs text-white uppercase focus:outline-none focus:border-[#00D4E8]"
                  />
                  <button
                    onClick={handleJoin}
                    className="min-h-[34px] lg:min-h-[38px] px-3.5 rounded-xl bg-[#168BFF]/20 hover:bg-[#168BFF]/35 border border-[#00D4E8]/50 text-[#F8FAFC] text-xs font-black cursor-pointer shrink-0"
                  >
                    Join
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-2.5 lg:p-4 rounded-2xl aaa-panel space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5" /> Sync Active
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {peers.length + 1} Driver{peers.length > 0 ? 's' : ''}
                </span>
              </div>

              <select
                value={selectedRouteId}
                onChange={(e) => setSelectedRouteId(e.target.value)}
                aria-label="Convoy Route"
                className="w-full min-h-[34px] lg:min-h-[38px] px-2.5 rounded-xl bg-[#101318] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00D4E8]"
              >
                {ROUTES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} — {r.titleEn}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={convoyTime}
                  onChange={(e) => setConvoyTime(e.target.value as TimeOfDayId)}
                  aria-label="Convoy Time of Day"
                  className="min-h-[32px] px-2 rounded-xl bg-[#101318] border border-white/15 text-[11px] text-white focus:outline-none focus:border-[#00D4E8]"
                >
                  {TIME_OF_DAY_PRESETS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <select
                  value={convoyWeather}
                  onChange={(e) => setConvoyWeather(e.target.value as WeatherId)}
                  aria-label="Convoy Weather"
                  className="min-h-[32px] px-2 rounded-xl bg-[#101318] border border-white/15 text-[11px] text-white focus:outline-none focus:border-[#00D4E8]"
                >
                  {WEATHER_PRESETS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => onLaunchConvoy(selectedRoute, convoyTime, convoyWeather)}
                className="w-full min-h-[36px] lg:min-h-[40px] rounded-xl sim-btn-amber text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Launch Convoy Drive
              </button>
            </div>
          )}

          {/* Active Drivers */}
          <div className="p-2.5 lg:p-4 rounded-2xl aaa-panel flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
            <h3 className="text-[10px] lg:text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Drivers in Convoy
            </h3>
            <div className="space-y-1 flex-1 min-h-0 overflow-y-auto">
              <div className="p-1.5 lg:p-2 rounded-xl bg-[#222B38] border border-[#168BFF]/45 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Bus className="w-4 h-4 text-[#00D4E8] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white truncate">
                      {progress.driverName} (You)
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">{activeBus.name}</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-emerald-400 shrink-0">READY</span>
              </div>

              {visiblePeers.map((p) => (
                <div
                  key={p.peerId}
                  className="p-1.5 lg:p-2 rounded-xl sim-card flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Bus className="w-4 h-4 text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{p.driverName}</div>
                      <div className="text-[10px] text-slate-400 truncate">{p.activeStopName}</div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-sky-300 tabular-nums shrink-0">
                    {p.speedKmh} km/h
                  </span>
                </div>
              ))}

              {roomCode && peers.length === 0 && (
                <p className="text-[10px] lg:text-[11px] text-slate-400 leading-snug line-clamp-2">
                  Share <strong className="text-[#00D4E8] font-mono">{roomCode}</strong> in another browser tab to sync 3D convoy buses.
                </p>
              )}
            </div>

            {/* Convoy & Career Leaderboard */}
            <div className="pt-2 mt-2 border-t border-white/10 space-y-1 shrink-0">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#00D4E8]">
                <span className="flex items-center gap-1">
                  <Trophy className="w-3 h-3" />
                  Convoy Leaderboard
                </span>
                <span className="font-mono text-slate-400">{progress.xp} XP</span>
              </div>
              <div className="space-y-1 max-h-24 overflow-y-auto">
                {leaderboardEntries.slice(0, 3).map((row, idx) => (
                  <div
                    key={row.id}
                    className="px-2 py-1 rounded-lg bg-[#101318] border border-white/10 flex items-center justify-between gap-2 text-[10px] font-mono"
                  >
                    <span className="truncate text-slate-200">
                      #{idx + 1} {row.driverName}
                    </span>
                    <span className="text-emerald-400 shrink-0 tabular-nums">
                      {row.isSelf
                        ? `${row.trips} trips · ${row.km.toFixed(1)}km · ${row.safety}%`
                        : `${row.liveSpeed} km/h`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Convoy Radio Dispatch Chat */}
        <div className="col-span-7 p-2.5 lg:p-4 rounded-2xl aaa-panel flex flex-col justify-between min-h-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 pb-1.5 lg:pb-2 border-b border-white/10 text-xs font-bold uppercase tracking-wider text-slate-300 shrink-0">
            <span className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#00D4E8]" />
              Convoy VHF Radio Chat
            </span>
            {messages.length > 4 && (
              <span className="text-[10px] font-mono text-slate-400">
                Latest 4 of {messages.length}
              </span>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto py-1.5 lg:py-2 flex flex-col justify-end gap-1 lg:gap-1.5">
            {visibleMessages.length === 0 ? (
              <div className="text-xs text-slate-500 text-center my-auto">
                {roomCode
                  ? 'No radio transmissions yet. Say Vanakkam to your convoy!'
                  : 'Host or join a room to open Convoy VHF Radio.'}
              </div>
            ) : (
              visibleMessages.map((m) => (
                <div
                  key={m.id}
                  className="p-1.5 lg:p-2 rounded-xl sim-card text-xs truncate"
                >
                  <span className="font-bold text-[#00D4E8] mr-2">{m.sender}:</span>
                  <span className="text-slate-200">{m.text}</span>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-white/10 flex gap-2 shrink-0">
            <input
              type="text"
              disabled={!roomCode}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
              placeholder={roomCode ? 'Transmit message to convoy...' : 'Join a room first'}
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#101318] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00D4E8] disabled:opacity-40"
            />
            <button
              disabled={!roomCode || !chatText.trim()}
              onClick={handleSendChat}
              className="min-h-[38px] px-4 rounded-xl sim-btn-amber disabled:opacity-40 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
