import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Compass,
  Flame,
  HeartHandshake,
  LayoutGrid,
  MessageSquare,
  Mic,
  Plus,
  ScanLine,
  Sparkles,
  UserCircle2,
  Wand2,
} from 'lucide-react';
import {
  AppTab,
  BirthProfile,
  Language,
  ManifestationCallContext,
  MarriageCallContext,
} from './types/astro';
import { UI_LABELS } from './lib/constants';
import { calculateJathagam } from './lib/vedicEngine';
import { CosmicBackdrop } from './components/CosmicBackdrop';
import { OnboardingGate } from './components/OnboardingGate';
import { DailyPanchangamBar } from './components/DailyPanchangamBar';
import { JathagamView } from './components/JathagamView';
import { cancelAllActiveRequests } from './services/apiEngine';

// Lazy chunk loaders reused for silent hover/focus prefetching (0ms tab switch)
const TAB_LOADERS: Partial<Record<AppTab, () => Promise<unknown>>> = {
  predictions: () => import('./components/PredictionsView'),
  manifestation: () => import('./components/ManifestationStudioView'),
  dasa: () => import('./components/DasaGocharaView'),
  prashna: () => import('./components/PrashnaView'),
  marriage: () => import('./components/MarriagePoruthamView'),
  scanner: () => import('./components/CosmicScannerView'),
  muhurtham: () => import('./components/MuhurthamFinderView'),
  chat: () => import('./components/LiveChatView'),
  voice: () => import('./components/LiveVoiceView'),
};
const prefetchedTabs = new Set<AppTab>();
function prefetchTab(tab: AppTab) {
  if (prefetchedTabs.has(tab)) return;
  const loader = TAB_LOADERS[tab];
  if (!loader) return;
  prefetchedTabs.add(tab);
  void loader();
}

// Code-split heavy views for ultra-fast first load
const PredictionsView = lazy(() =>
  import('./components/PredictionsView').then((m) => ({ default: m.PredictionsView }))
);
const DasaGocharaView = lazy(() =>
  import('./components/DasaGocharaView').then((m) => ({ default: m.DasaGocharaView }))
);
const PrashnaView = lazy(() =>
  import('./components/PrashnaView').then((m) => ({ default: m.PrashnaView }))
);
const MarriagePoruthamView = lazy(() =>
  import('./components/MarriagePoruthamView').then((m) => ({ default: m.MarriagePoruthamView }))
);
const CosmicScannerView = lazy(() =>
  import('./components/CosmicScannerView').then((m) => ({ default: m.CosmicScannerView }))
);
const MuhurthamFinderView = lazy(() =>
  import('./components/MuhurthamFinderView').then((m) => ({ default: m.MuhurthamFinderView }))
);
const LiveChatView = lazy(() =>
  import('./components/LiveChatView').then((m) => ({ default: m.LiveChatView }))
);
const LiveVoiceView = lazy(() =>
  import('./components/LiveVoiceView').then((m) => ({ default: m.LiveVoiceView }))
);
const ManifestationStudioView = lazy(() =>
  import('./components/ManifestationStudioView').then((m) => ({
    default: m.ManifestationStudioView,
  }))
);
const AdminPinModal = lazy(() => import('./components/AdminPinModal'));

interface SidebarNavItem {
  id: AppTab;
  label: string;
  icon: typeof LayoutGrid;
}

const SidebarNavList = memo(function SidebarNavList({
  items,
  activeTab,
  onSelect,
}: {
  items: SidebarNavItem[];
  activeTab: AppTab;
  onSelect: (tab: AppTab) => void;
}) {
  return (
    <nav className="cosmic-scroll min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5 pb-3">
      {items.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            onMouseEnter={() => prefetchTab(item.id)}
            onFocus={() => prefetchTab(item.id)}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] leading-snug font-medium transition whitespace-nowrap ${
              active
                ? 'bg-[#E5C158]/14 text-[#F9E8B0] border border-[#E5C158]/28'
                : 'border border-transparent text-slate-300 hover:bg-white/[0.04] hover:text-white'
            }`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#E5C158]' : 'text-slate-400'}`} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
});

const PROFILES_KEY = 'astromind_profiles_v1';
const ACTIVE_PROFILE_KEY = 'astromind_active_profile_v1';

function ViewGlassSkeleton() {
  return (
    <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5 animate-pulse">
      <div className="h-4 w-36 rounded bg-white/[0.08]" />
      <div className="h-8 w-64 max-w-full rounded bg-white/[0.10]" />
      <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
        <div className="h-28 rounded-xl border border-white/[0.06] bg-white/[0.03]" />
        <div className="h-28 rounded-xl border border-white/[0.06] bg-white/[0.03]" />
        <div className="h-28 rounded-xl border border-white/[0.06] bg-white/[0.03]" />
      </div>
    </div>
  );
}

export default function App() {
  const [profiles, setProfiles] = useState<BirthProfile[]>(() => {
    try {
      const raw = localStorage.getItem(PROFILES_KEY);
      return raw ? (JSON.parse(raw) as BirthProfile[]) : [];
    } catch {
      return [];
    }
  });

  const [activeId, setActiveId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_PROFILE_KEY);
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<AppTab>('jathagam');
  const [showAddModal, setShowAddModal] = useState(false);
  const [marriageCallContext, setMarriageCallContext] = useState<MarriageCallContext | null>(null);
  const [manifestationCallContext, setManifestationCallContext] =
    useState<ManifestationCallContext | null>(null);

  // Admin session token lives strictly in React memory (never persisted in browser storage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [showAdminPinModal, setShowAdminPinModal] = useState(false);
  const [debugToast, setDebugToast] = useState<string | null>(null);
  const logoTapTimestampsRef = useRef<number[]>([]);

  const adminDebugUnlocked = Boolean(adminToken);

  const flashToast = useCallback((msg: string) => {
    setDebugToast(msg);
    window.setTimeout(() => setDebugToast((prev) => (prev === msg ? null : prev)), 2400);
  }, []);

  const triggerAdminToggle = useCallback(() => {
    setAdminToken((prev) => {
      if (prev) {
        flashToast('Admin Debug Panel hidden');
        return null;
      }
      setShowAdminPinModal(true);
      return null;
    });
  }, [flashToast]);

  const handleLogoTap = useCallback(() => {
    const now = Date.now();
    const recent = logoTapTimestampsRef.current.filter((ts) => now - ts < 2200);
    recent.push(now);
    logoTapTimestampsRef.current = recent;
    if (recent.length >= 5) {
      logoTapTimestampsRef.current = [];
      triggerAdminToggle();
    }
  }, [triggerAdminToggle]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        triggerAdminToggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerAdminToggle]);

  const activeProfile = useMemo(() => {
    if (profiles.length === 0) return null;
    return profiles.find((p) => p.id === activeId) || profiles[0];
  }, [profiles, activeId]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
      if (activeId) localStorage.setItem(ACTIVE_PROFILE_KEY, activeId);
    } catch {
      // ignore storage errors
    }
  }, [profiles, activeId]);

  const chart = useMemo(() => {
    if (!activeProfile) return null;
    return calculateJathagam(activeProfile);
  }, [activeProfile]);

  const handleSaveProfile = useCallback((profile: BirthProfile) => {
    cancelAllActiveRequests();
    setProfiles((prev) => {
      const exists = prev.some((p) => p.id === profile.id);
      return exists ? prev.map((p) => (p.id === profile.id ? profile : p)) : [...prev, profile];
    });
    setActiveId(profile.id);
    setShowAddModal(false);
    setActiveTab('jathagam');
  }, []);

  const handleLanguageChange = useCallback(
    (lang: Language) => {
      if (!activeProfile) return;
      cancelAllActiveRequests();
      setProfiles((prev) =>
        prev.map((p) => (p.id === activeProfile.id ? { ...p, language: lang } : p))
      );
    },
    [activeProfile]
  );

  const handleSelectProfile = useCallback((nextId: string) => {
    cancelAllActiveRequests();
    setActiveId(nextId);
  }, []);

  // Mandatory First-Opening Onboarding Gate (No Bypass)
  if (!activeProfile || !chart) {
    return (
      <div className="relative min-h-screen bg-[#05060F] text-white">
        <CosmicBackdrop showMandala={false} />
        <OnboardingGate onComplete={handleSaveProfile} />
      </div>
    );
  }

  const labels = UI_LABELS[activeProfile.language] || UI_LABELS.en;
  const navItems: { id: AppTab; label: string; icon: typeof LayoutGrid }[] = [
    { id: 'jathagam', label: labels.jathagam, icon: LayoutGrid },
    { id: 'predictions', label: labels.predictions, icon: Sparkles },
    { id: 'manifestation', label: labels.manifestation, icon: Wand2 },
    { id: 'dasa', label: labels.dasa, icon: Compass },
    { id: 'prashna', label: labels.prashna, icon: Flame },
    { id: 'marriage', label: labels.marriage, icon: HeartHandshake },
    { id: 'scanner', label: labels.scanner, icon: ScanLine },
    { id: 'muhurtham', label: labels.muhurtham, icon: CalendarClock },
    { id: 'chat', label: labels.chat, icon: MessageSquare },
    { id: 'voice', label: labels.voice, icon: Mic },
  ];

  return (
    <div className="relative min-h-screen bg-[#05060F] text-[#F3F1EA]">
      <CosmicBackdrop showMandala />

      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:justify-between border-r border-white/[0.08] bg-[#060916]/75 backdrop-blur-xl sticky top-0 h-screen p-4">
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="mb-6 shrink-0 px-1.5">
              <button
                type="button"
                onClick={handleLogoTap}
                className="font-serif text-3xl font-semibold tracking-tight gold-gradient-text whitespace-nowrap cursor-pointer select-none focus:outline-none"
                aria-label="AstroMind"
              >
                AstroMind
              </button>
            </div>

            <SidebarNavList items={navItems} activeTab={activeTab} onSelect={setActiveTab} />
          </div>

          {/* Family Profile Switcher & Language */}
          <div className="shrink-0 space-y-4 border-t border-white/[0.08] pt-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400">Active Profile</span>
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E5C158] hover:underline"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>
              <div className="relative flex items-center gap-2">
                <UserCircle2 className="h-4 w-4 shrink-0 text-slate-400" />
                <select
                  value={activeProfile.id}
                  onChange={(e) => handleSelectProfile(e.target.value)}
                  className="w-full truncate rounded-lg border border-white/10 bg-[#080C1D]/90 px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#E5C158]/50"
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-[#080C1D]/80 p-1">
              {(
                [
                  { id: 'ta', label: 'தமிழ்' },
                  { id: 'en', label: 'EN' },
                  { id: 'tanglish', label: 'Tanglish' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleLanguageChange(opt.id)}
                  className={`rounded py-1 text-[11px] font-medium transition ${
                    activeProfile.language === opt.id
                      ? 'bg-[#E5C158] text-[#05060F]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Slim Top Header */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#060916]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
            <button
              type="button"
              onClick={handleLogoTap}
              className="font-serif text-2xl font-semibold gold-gradient-text whitespace-nowrap select-none focus:outline-none"
              aria-label="AstroMind"
            >
              AstroMind
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleLanguageChange(
                    activeProfile.language === 'en'
                      ? 'ta'
                      : activeProfile.language === 'ta'
                        ? 'tanglish'
                        : 'en'
                  )
                }
                className="rounded-lg border border-white/12 px-2.5 py-1 text-[11px] font-medium text-[#E5C158]"
              >
                {activeProfile.language === 'ta'
                  ? 'தமிழ்'
                  : activeProfile.language === 'tanglish'
                    ? 'Tanglish'
                    : 'EN'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="rounded-lg border border-white/12 p-1.5 text-slate-300"
                aria-label="Add family profile"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1340px] flex-1 px-4 py-6 pb-28 sm:px-6 lg:px-10 lg:py-8 lg:pb-10">
            <DailyPanchangamBar profile={activeProfile} chart={chart} />

            <Suspense fallback={<ViewGlassSkeleton />}>
              {activeTab === 'jathagam' && (
                <JathagamView
                  profile={activeProfile}
                  chart={chart}
                  onSwitchTab={(tab) => setActiveTab(tab)}
                />
              )}
              {activeTab === 'predictions' && (
                <PredictionsView
                  profile={activeProfile}
                  chart={chart}
                  adminDebugUnlocked={adminDebugUnlocked}
                />
              )}
              {activeTab === 'manifestation' && (
                <ManifestationStudioView
                  profile={activeProfile}
                  chart={chart}
                  adminDebugUnlocked={adminDebugUnlocked}
                  onOpenManifestationCall={(ctx) => {
                    setMarriageCallContext(null);
                    setManifestationCallContext(ctx);
                    setActiveTab('voice');
                  }}
                />
              )}
              {activeTab === 'dasa' && (
                <DasaGocharaView profile={activeProfile} chart={chart} />
              )}
              {activeTab === 'prashna' && (
                <PrashnaView profile={activeProfile} />
              )}
              {activeTab === 'marriage' && (
                <MarriagePoruthamView
                  activeProfile={activeProfile}
                  adminDebugUnlocked={adminDebugUnlocked}
                  onOpenMarriageCall={(ctx) => {
                    setManifestationCallContext(null);
                    setMarriageCallContext(ctx);
                    setActiveTab('voice');
                  }}
                />
              )}
              {activeTab === 'scanner' && (
                <CosmicScannerView profile={activeProfile} chart={chart} />
              )}
              {activeTab === 'muhurtham' && (
                <MuhurthamFinderView profile={activeProfile} chart={chart} />
              )}
              {activeTab === 'chat' && (
                <LiveChatView profile={activeProfile} chart={chart} />
              )}
              {activeTab === 'voice' && (
                <LiveVoiceView
                  profile={activeProfile}
                  chart={chart}
                  onChangeLanguage={handleLanguageChange}
                  marriageCallContext={marriageCallContext}
                  onClearMarriageCall={() => setMarriageCallContext(null)}
                  manifestationCallContext={manifestationCallContext}
                  onClearManifestationCall={() => setManifestationCallContext(null)}
                />
              )}
            </Suspense>
          </main>
        </div>
      </div>

      {/* Mobile Floating Glass Dock */}
      <nav className="cosmic-scroll fixed bottom-3 left-3 right-3 z-40 flex items-center gap-1 overflow-x-auto rounded-2xl border border-[#E5C158]/20 bg-[#070B1C]/90 px-1.5 py-1.5 shadow-2xl backdrop-blur-xl lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              onTouchStart={() => prefetchTab(item.id)}
              className={`flex min-w-[58px] shrink-0 flex-col items-center justify-center rounded-xl px-2 py-1.5 text-[10px] transition ${
                active ? 'bg-[#E5C158]/16 text-[#F0D788]' : 'text-slate-400'
              }`}
              aria-label={item.label}
            >
              <Icon className="h-4 w-4" />
              <span className="mt-0.5 whitespace-nowrap">
                {item.id === 'manifestation' ? item.label : item.label.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Add Family Profile Modal */}
      {showAddModal && (
        <OnboardingGate
          isModal
          onCancel={() => setShowAddModal(false)}
          onComplete={handleSaveProfile}
        />
      )}

      {/* Secret Server-Verified Admin Debug PIN Modal */}
      {showAdminPinModal && (
        <Suspense fallback={null}>
          <AdminPinModal
            onClose={() => setShowAdminPinModal(false)}
            onUnlocked={(token) => {
              setAdminToken(token);
              setShowAdminPinModal(false);
              flashToast('Admin Debug Panel unlocked');
            }}
          />
        </Suspense>
      )}

      {/* Subtle secret debug toast */}
      {debugToast && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-[#E5C158]/40 bg-[#080C1D]/95 px-4 py-2 text-xs font-medium text-[#F9E8B0] shadow-xl backdrop-blur-xl lg:bottom-6">
          {debugToast}
        </div>
      )}
    </div>
  );
}
