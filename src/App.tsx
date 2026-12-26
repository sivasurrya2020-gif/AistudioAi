import { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import { AppTab, BirthProfile, Language, MarriageCallContext } from './types/astro';
import { UI_LABELS } from './lib/constants';
import { calculateJathagam } from './lib/vedicEngine';
import { CosmicBackdrop } from './components/CosmicBackdrop';
import { OnboardingGate } from './components/OnboardingGate';
import { DailyPanchangamBar } from './components/DailyPanchangamBar';
import { JathagamView } from './components/JathagamView';
import { PredictionsView } from './components/PredictionsView';
import { DasaGocharaView } from './components/DasaGocharaView';
import { PrashnaView } from './components/PrashnaView';
import { MarriagePoruthamView } from './components/MarriagePoruthamView';
import { CosmicScannerView } from './components/CosmicScannerView';
import { MuhurthamFinderView } from './components/MuhurthamFinderView';
import { LiveChatView } from './components/LiveChatView';
import { LiveVoiceView } from './components/LiveVoiceView';

const PROFILES_KEY = 'astromind_profiles_v1';
const ACTIVE_PROFILE_KEY = 'astromind_active_profile_v1';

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

  const handleSaveProfile = (profile: BirthProfile) => {
    setProfiles((prev) => {
      const exists = prev.some((p) => p.id === profile.id);
      return exists ? prev.map((p) => (p.id === profile.id ? profile : p)) : [...prev, profile];
    });
    setActiveId(profile.id);
    setShowAddModal(false);
    setActiveTab('jathagam');
  };

  const handleLanguageChange = (lang: Language) => {
    if (!activeProfile) return;
    setProfiles((prev) =>
      prev.map((p) => (p.id === activeProfile.id ? { ...p, language: lang } : p))
    );
  };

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
        <aside className="hidden lg:flex lg:w-[268px] lg:shrink-0 lg:flex-col lg:justify-between border-r border-white/[0.08] bg-[#060916]/75 backdrop-blur-xl sticky top-0 h-screen p-5">
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="mb-6 shrink-0 px-1">
              <span className="font-serif text-3xl font-semibold tracking-tight gold-gradient-text whitespace-nowrap">
                AstroMind
              </span>
            </div>

            <nav className="cosmic-scroll min-h-0 flex-1 space-y-1 overflow-y-auto pr-1 pb-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition whitespace-nowrap ${
                      active
                        ? 'bg-[#E5C158]/14 text-[#F9E8B0] border border-[#E5C158]/28'
                        : 'border border-transparent text-slate-300 hover:bg-white/[0.04] hover:text-white'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#E5C158]' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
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
                  onChange={(e) => setActiveId(e.target.value)}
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
            <span className="font-serif text-2xl font-semibold gold-gradient-text whitespace-nowrap">
              AstroMind
            </span>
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

            {activeTab === 'jathagam' && (
              <JathagamView
                profile={activeProfile}
                chart={chart}
                onSwitchTab={(tab) => setActiveTab(tab)}
              />
            )}
            {activeTab === 'predictions' && (
              <PredictionsView profile={activeProfile} chart={chart} />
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
                onOpenMarriageCall={(ctx) => {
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
              />
            )}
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
              className={`flex min-w-[54px] shrink-0 flex-col items-center justify-center rounded-xl px-2 py-1.5 text-[10px] transition ${
                active ? 'bg-[#E5C158]/16 text-[#F0D788]' : 'text-slate-400'
              }`}
              aria-label={item.label}
            >
              <Icon className="h-4 w-4" />
              <span className="mt-0.5 max-w-[56px] truncate">{item.label.split(' ')[0]}</span>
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
    </div>
  );
}
