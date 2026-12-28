"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Calendar,
  ChevronDown,
  Crown,
  Download,
  Home,
  Info,
  Menu,
  RefreshCw,
  Search,
  Star,
  TrendingUp,
  Trophy,
  User,
  Users,
  X,
} from "lucide-react";
import {
  ClubMember,
  MemberSummary,
  MonthLabels,
  MonthlyGains,
  MonthlyStatuses,
  PeriodMode,
  StatusTone,
} from "@/types/club";
import {
  calculateAverageFans,
  calculateTargetPercentage,
  formatOneDecimal,
  getMonthStatus,
  getOverallStatus,
  hasAnyMonthData,
  summarizeMember,
  toNumberOrNull,
  normalizeSearchText,
} from "@/lib/calculations";
import ClubAdminPanel from "@/components/ClubAdminPanel";

interface MembersApiResponse {
  circleId: string;
  circleName: string;
  comment?: string;
  leaderName?: string;
  monthlyRank?: number;
  targetFans: number;
  source: "uma.moe" | "imported" | "demo" | "data-json";
  lastSyncedAt: string;
  monthLabels: MonthLabels;
  periodMode?: PeriodMode;
  availableMonths?: string[];
  totalMembers: number;
  activeMembers?: number;
  stats?: {
    monthlyFans: number;
    fansToday: number;
    dailyGain: number;
  };
  members: ClubMember[];
  bottom3: MemberSummary[];
  bottom10: MemberSummary[];
}

type NavTab = "dashboard" | "member" | "progress" | "achievements" | "about";

function formatNumberID(num: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(num));
}

function getMonthBadgeClasses(tone: StatusTone): string {
  switch (tone) {
    case "pass":
      return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold";
    case "below":
      return "bg-rose-500/20 text-rose-300 border-rose-500/40 font-bold";
    default:
      return "bg-white/5 text-purple-200/60 border-purple-500/20";
  }
}

function getOverallCellClasses(tone: StatusTone): string {
  switch (tone) {
    case "pass":
      return "bg-emerald-600/80 text-white";
    case "warning":
      return "bg-amber-600/80 text-white";
    case "danger":
      return "bg-rose-600/80 text-white";
    default:
      return "bg-[#19102e] text-purple-100";
  }
}

export default function FanTrackerApp() {
  const [activeNav, setActiveNav] = useState<NavTab>("dashboard");
  const [progressSubTab, setProgressSubTab] = useState<"bottom3" | "review" | "import">("review");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAllRanking, setShowAllRanking] = useState(false);
  const [rankingMode, setRankingMode] = useState<"top" | "bottom10">("top");
  const [memberSearch, setMemberSearch] = useState("");

  const [allMembers, setAllMembers] = useState<ClubMember[]>([]);
  const [accountQuery, setAccountQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [suggestions, setSuggestions] = useState<ClubMember[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const [targetFans, setTargetFans] = useState<number>(90);
  const [targetInput, setTargetInput] = useState<string>("90");
  const [minDailyFans, setMinDailyFans] = useState<number>(3_000_000);
  const [minDailyInput, setMinDailyInput] = useState<string>("3");

  const [gains, setGains] = useState<MonthlyGains>({
    month3: null,
    month2: null,
    month1: null,
  });
  const [monthlyStatuses, setMonthlyStatuses] = useState<MonthlyStatuses | undefined>(undefined);
  const [gainInputs, setGainInputs] = useState<{
    month3: string;
    month2: string;
    month1: string;
  }>({
    month3: "",
    month2: "",
    month1: "",
  });

  const [periodMode, setPeriodMode] = useState<PeriodMode>("current");
  const [circleId, setCircleId] = useState("528158136");
  const [circleName, setCircleName] = useState("Uma Taida");
  const [clubComment, setClubComment] = useState("WE ARE EVERLAST FAMILY");
  const [leaderName, setLeaderName] = useState("Moby");
  const [monthlyRank, setMonthlyRank] = useState(379);
  const [source, setSource] = useState<"uma.moe" | "imported" | "demo" | "data-json">("data-json");
  const [lastSyncedAt, setLastSyncedAt] = useState("");
  const [totalMembers, setTotalMembers] = useState(30);
  const [activeMembers, setActiveMembers] = useState(30);
  const [clubStats, setClubStats] = useState({
    monthlyFans: 4572399671,
    fansToday: 120853953,
    dailyGain: 136671707,
  });
  const [bottom3, setBottom3] = useState<MemberSummary[]>([]);
  const [bottom10, setBottom10] = useState<MemberSummary[]>([]);
  const [monthLabels, setMonthLabels] = useState<MonthLabels>({
    month3: "Okt",
    month2: "Nov",
    month1: "Des",
  });

  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "ok" | "error" | "info";
    text: string;
  } | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const reviewSectionRef = useRef<HTMLDivElement>(null);

  const fetchClubOverview = async (q = "", mode: PeriodMode = periodMode, force = false) => {
    setLoadingSuggestions(true);
    try {
      const res = await fetch(
        `/api/club-data?period=${encodeURIComponent(mode)}&q=${encodeURIComponent(q)}${
          force ? "&force=1" : ""
        }`,
        {
          cache: "no-store",
        }
      );
      if (!res.ok) return;
      const data = (await res.json()) as MembersApiResponse;
      setSuggestions(data.members);
      if (!q) {
        setAllMembers(data.members);
      }
      setCircleId(data.circleId);
      setCircleName(data.circleName);
      if (data.comment) setClubComment(data.comment);
      if (data.leaderName) setLeaderName(data.leaderName);
      if (data.monthlyRank) setMonthlyRank(data.monthlyRank);
      setSource(data.source);
      setLastSyncedAt(data.lastSyncedAt);
      setTotalMembers(data.totalMembers);
      setActiveMembers(data.activeMembers ?? Math.min(30, data.totalMembers));
      if (data.stats) setClubStats(data.stats);
      setBottom3(data.bottom3 || []);
      setBottom10(data.bottom10 || data.bottom3 || []);
      setMonthLabels(data.monthLabels);
      setTargetFans(data.targetFans);
      setTargetInput(String(data.targetFans));
    } finally {
      setLoadingSuggestions(false);
    }
  };

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("uma_min_daily_fans");
      if (saved) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed >= 0) {
          setMinDailyFans(parsed);
          setMinDailyInput(String(parsed / 1_000_000));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    fetchClubOverview("", periodMode);

    const intervalMs = 10 * 60 * 1000;
    const intervalId = setInterval(() => {
      fetchClubOverview("", periodMode);
    }, intervalMs);

    return () => clearInterval(intervalId);
  }, [periodMode]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const res = await fetch(
          `/api/club-data?period=${encodeURIComponent(periodMode)}&q=${encodeURIComponent(accountQuery)}`,
          {
            cache: "no-store",
          }
        );
        if (res.ok) {
          const data = (await res.json()) as MembersApiResponse;
          setSuggestions(data.members);
        }
      } finally {
        setLoadingSuggestions(false);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [accountQuery, periodMode]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectMember = async (ignOrId: string, openReviewTab = false) => {
    setDropdownOpen(false);
    setHighlightedIdx(-1);
    if (openReviewTab) {
      setProgressSubTab("review");
      setActiveNav("progress");
    }
    try {
      const res = await fetch(
        `/api/members/${encodeURIComponent(ignOrId)}?period=${encodeURIComponent(periodMode)}`,
        {
          cache: "no-store",
        }
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        member: ClubMember;
        monthLabels: MonthLabels;
      };
      const m = data.member;
      setAccountQuery(m.ign);
      setGains(m.monthlyGains);
      setMonthlyStatuses(m.monthlyStatuses);
      setGainInputs({
        month3: m.monthlyGains.month3 !== null ? String(m.monthlyGains.month3) : "",
        month2: m.monthlyGains.month2 !== null ? String(m.monthlyGains.month2) : "",
        month1: m.monthlyGains.month1 !== null ? String(m.monthlyGains.month1) : "",
      });
      if (data.monthLabels) {
        setMonthLabels(data.monthLabels);
      }
      setTimeout(() => {
        reviewSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 100);
    } catch {
      // Ignore transient error
    }
  };

  const handleGainChange = (key: keyof MonthlyGains, raw: string) => {
    setGainInputs((prev) => ({ ...prev, [key]: raw }));
    setGains((prev) => ({ ...prev, [key]: toNumberOrNull(raw) }));
    setMonthlyStatuses((prev) => (prev ? { ...prev, [key]: "active" } : prev));
  };

  const handleTargetChange = (raw: string) => {
    setTargetInput(raw);
    const parsed = Number(raw);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setTargetFans(parsed);
    }
  };

  const handleMinDailyChange = (rawMillions: string) => {
    setMinDailyInput(rawMillions);
    const parsed = Number(rawMillions);
    if (!Number.isNaN(parsed) && parsed >= 0) {
      const exact = Math.round(parsed * 1_000_000);
      setMinDailyFans(exact);
      try {
        window.localStorage.setItem("uma_min_daily_fans", String(exact));
      } catch {
        // Ignore storage errors
      }
    }
  };

  const handleReset = () => {
    setAccountQuery("");
    setDropdownOpen(false);
    setHighlightedIdx(-1);
    setGains({ month3: null, month2: null, month1: null });
    setMonthlyStatuses(undefined);
    setGainInputs({ month3: "", month2: "", month1: "" });
  };

  const handleQuickSync = async () => {
    setSyncing(true);
    setStatusMessage(null);
    try {
      await fetchClubOverview(accountQuery, periodMode, true);
      setStatusMessage({
        type: "ok",
        text: "Data berhasil diperbarui dari uma.moe.",
      });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Gagal memperbarui data dari uma.moe.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSync = async (newCircleId: string, apiKey: string, newTarget: number) => {
    setSyncing(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/club/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          circleId: newCircleId,
          apiKey,
          targetFans: newTarget,
        }),
      });
      const json = (await res.json()) as { ok: boolean; message: string };
      setStatusMessage({
        type: json.ok ? "ok" : "error",
        text: json.message,
      });
      await fetchClubOverview(accountQuery);
    } catch {
      setStatusMessage({
        type: "error",
        text: "Gagal menghubungi server lokal untuk sinkronisasi.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleImport = async (
    rawText: string,
    format: "json" | "csv",
    newCircleName: string,
    newCircleId: string
  ) => {
    setSyncing(true);
    setStatusMessage(null);
    try {
      const endpoint = format === "json" ? "/api/club-data" : "/api/club/import";
      const payload =
        format === "json"
          ? { rawText, period: periodMode }
          : {
              rawText,
              format,
              circleName: newCircleName,
              circleId: newCircleId,
            };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok: boolean; message: string };
      setStatusMessage({
        type: json.ok ? "ok" : "error",
        text: json.message,
      });
      if (json.ok) {
        await fetchClubOverview(accountQuery, periodMode);
      }
    } catch {
      setStatusMessage({
        type: "error",
        text: "Gagal memproses import data.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const avgFans = useMemo(
    () => calculateAverageFans(gains, monthlyStatuses),
    [gains, monthlyStatuses]
  );
  const pctTarget = useMemo(
    () => calculateTargetPercentage(avgFans, targetFans),
    [avgFans, targetFans]
  );
  const activeData = useMemo(() => hasAnyMonthData(gains), [gains]);
  const overallStatus = useMemo(
    () => getOverallStatus(pctTarget, activeData),
    [pctTarget, activeData]
  );

  const rankedMembers = useMemo(() => {
    return [...allMembers]
      .sort((a, b) => (b.monthlyGains.month1 ?? 0) - (a.monthlyGains.month1 ?? 0))
      .map((m) => summarizeMember(m, targetFans));
  }, [allMembers, targetFans]);

  const displayedRanking = useMemo(() => {
    if (rankingMode === "bottom10") {
      return bottom10;
    }
    return showAllRanking ? rankedMembers : rankedMembers.slice(0, 5);
  }, [rankingMode, bottom10, showAllRanking, rankedMembers]);

  const memberPct = useMemo(() => {
    const cap = 30;
    return Math.min(100, Math.round((Math.min(activeMembers, cap) / cap) * 100));
  }, [activeMembers]);

  const monthRows: Array<{
    num: 3 | 2 | 1;
    key: keyof MonthlyGains;
    label: string;
  }> = [
    { num: 3, key: "month3", label: monthLabels.month3 },
    { num: 2, key: "month2", label: monthLabels.month2 },
    { num: 1, key: "month1", label: monthLabels.month1 },
  ];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen && (e.key === "ArrowDown" || e.key === "Enter")) {
      setDropdownOpen(true);
      return;
    }
    if (!dropdownOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter" && highlightedIdx >= 0 && suggestions[highlightedIdx]) {
      e.preventDefault();
      handleSelectMember(suggestions[highlightedIdx].ign);
    } else if (e.key === "Escape") {
      setDropdownOpen(false);
    }
  };

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: "dashboard", label: "Dashboard", icon: <Home className="w-3.5 h-3.5" /> },
    { id: "member", label: "Member", icon: <Users className="w-3.5 h-3.5" /> },
    { id: "progress", label: "Club Progress", icon: <TrendingUp className="w-3.5 h-3.5" /> },
    { id: "achievements", label: "Achievements", icon: <Award className="w-3.5 h-3.5" /> },
    { id: "about", label: "About Uma Taida", icon: <Info className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="relative min-h-screen bg-[#0c0717] text-white overflow-x-hidden">
      {/* Desktop Background with Left & Right Characters */}
      <div
        className="hidden md:block fixed inset-0 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: "url('/bg-uma.jpg')" }}
        aria-hidden="true"
      />
      <div
        className="hidden md:block fixed inset-0 bg-gradient-to-b from-[#0d071b]/80 via-[#0d071b]/45 to-[#0b0615]/90 pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="hidden md:block fixed inset-0 bg-[radial-gradient(circle_at_center,rgba(15,8,30,0.72)_0%,rgba(12,6,24,0.28)_62%,rgba(10,5,18,0.6)_100%)] pointer-events-none"
        aria-hidden="true"
      />

      {/* Mobile Ambient Gradient */}
      <div
        className="md:hidden fixed inset-0 bg-gradient-to-b from-[#170c2e] via-[#0e081c] to-[#080412] pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 min-h-screen flex flex-col items-center px-3 py-3 sm:px-6 sm:py-5">
        {/* Top Header Bar */}
        <header className="w-full max-w-[780px] flex items-center justify-between py-2 px-1">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Menu"
            className="md:hidden p-2 rounded-xl bg-white/10 border border-purple-400/20 text-purple-100 hover:bg-white/15 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="hidden md:flex items-center gap-2 text-xs text-purple-200/70">
            <span className="px-2.5 py-1 rounded-full bg-white/5 border border-purple-400/20">
              ID: {circleId}
            </span>
          </div>

          {/* Center Logo */}
          <div className="text-center">
            <div className="flex items-center justify-center gap-2">
              <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-purple-300 drop-shadow-[0_0_8px_rgba(192,132,252,0.8)]" />
              <span className="text-lg sm:text-2xl font-black tracking-[0.18em] bg-gradient-to-r from-purple-200 via-white to-pink-200 bg-clip-text text-transparent uppercase">
                {circleName}
              </span>
            </div>
            <p className="text-[10px] sm:text-xs text-purple-200/75 tracking-[0.2em] mt-0.5">
              — Together We Grow —
            </p>
          </div>

          {/* Right Status + Profile */}
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/30 text-[11px] font-medium text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Online
            </span>
            <button
              type="button"
              onClick={() => setActiveNav("progress")}
              title="Sync & Pengaturan Club"
              className="p-2 rounded-full bg-[#1b1133]/80 border border-purple-400/30 text-purple-200 hover:bg-purple-700/40 transition-colors cursor-pointer"
            >
              <User className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Mobile Character Hero Banner (matching mobile mockup: both characters side-by-side) */}
        <div className="md:hidden w-full max-w-[480px] -mt-2 relative overflow-hidden rounded-t-3xl">
          <div className="grid grid-cols-2 h-52 sm:h-60">
            <div
              className="bg-no-repeat bg-[length:235%_auto] bg-[position:8%_10%]"
              style={{ backgroundImage: "url('/bg-uma.jpg')" }}
              aria-hidden="true"
            />
            <div
              className="bg-no-repeat bg-[length:235%_auto] bg-[position:92%_10%]"
              style={{ backgroundImage: "url('/bg-uma.jpg')" }}
              aria-hidden="true"
            />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0e081c]/40 via-transparent to-[#0e081c]" />
        </div>

        {/* Mobile Collapsible Nav Drawer */}
        {mobileMenuOpen && (
          <nav className="md:hidden w-full max-w-[480px] mb-3 p-2 rounded-2xl bg-[#160d2b]/95 border border-purple-400/25 backdrop-blur-md grid grid-cols-2 gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeNav === item.id
                    ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md"
                    : "text-purple-200/80 hover:bg-white/10"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        )}

        {/* Desktop Pill Navbar */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 my-2 rounded-full bg-[#160d2b]/80 border border-purple-400/25 backdrop-blur-md shadow-lg"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveNav(item.id)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                activeNav === item.id
                  ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-[0_0_15px_rgba(147,51,234,0.45)]"
                  : "text-purple-200/80 hover:text-white hover:bg-white/10"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Main Center Content */}
        <main
          className={`w-full ${
            activeNav === "member" ? "max-w-[940px]" : "max-w-[660px]"
          } flex-1 flex flex-col gap-3.5 -mt-10 md:mt-1 relative z-20 transition-all`}
        >
          {/* Club Identity Card */}
          <section className="rounded-2xl bg-[#190f30]/85 border border-purple-400/30 backdrop-blur-md px-4 py-3.5 sm:px-5 sm:py-4 shadow-xl flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-purple-600/40 to-indigo-700/40 border border-purple-400/35 flex items-center justify-center shadow-inner">
                <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-purple-300" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold text-white leading-tight">
                  {circleName}
                </h1>
                <p className="text-xs text-purple-200/70">Fan Growth Community</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#110a22]/80 border border-purple-400/25 text-xs font-medium text-purple-100">
                <Calendar className="w-3.5 h-3.5 text-purple-300" />
                2026 / 12 (JST)
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/35 text-xs font-semibold text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
              <button
                type="button"
                onClick={handleQuickSync}
                disabled={syncing}
                title="Tarik data terbaru sekarang dari uma.moe"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-60 border border-purple-400/40 text-xs font-bold text-white shadow-sm transition-all cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Syncing..." : "Sync Data"}
              </button>
            </div>
          </section>

          {/* TAB: DASHBOARD */}
          {activeNav === "dashboard" && (
            <>
              {/* 4 KPI Stat Cards (2x2 on sm+, 1 col on mobile) */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Monthly Fans */}
                <div className="rounded-2xl bg-gradient-to-br from-[#21133d]/85 to-[#160d29]/85 border border-purple-400/25 backdrop-blur-md p-4 shadow-lg flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-purple-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-purple-200/75 font-medium">Monthly Fans</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-white tracking-tight tabular-nums truncate">
                      {formatNumberID(clubStats.monthlyFans)}
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-400 mt-0.5">
                      ↑ Rank #{monthlyRank}
                    </p>
                  </div>
                </div>

                {/* Fans Today */}
                <div className="rounded-2xl bg-gradient-to-br from-[#162044]/85 to-[#101530]/85 border border-blue-400/25 backdrop-blur-md p-4 shadow-lg flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0">
                    <Star className="w-5 h-5 text-amber-300 fill-amber-300/80" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-blue-200/75 font-medium">Fans Today</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-white tracking-tight tabular-nums truncate">
                      {formatNumberID(clubStats.fansToday)}
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-400 mt-0.5">
                      ↑ +2.8%
                    </p>
                  </div>
                </div>

                {/* Daily Gain */}
                <div className="rounded-2xl bg-gradient-to-br from-[#112a34]/85 to-[#0c1d24]/85 border border-emerald-400/25 backdrop-blur-md p-4 shadow-lg flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5 text-emerald-300" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-emerald-200/75 font-medium">Daily Gain</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-white tracking-tight tabular-nums truncate">
                      {formatNumberID(clubStats.dailyGain)}
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-400 mt-0.5">
                      ↑ +1.9%
                    </p>
                  </div>
                </div>

                {/* Members */}
                <div className="rounded-2xl bg-gradient-to-br from-[#23143f]/85 to-[#170d2b]/85 border border-purple-400/25 backdrop-blur-md p-4 shadow-lg flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/30 flex items-center justify-center shrink-0">
                    <Crown className="w-5 h-5 text-fuchsia-300" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-purple-200/75 font-medium">Members</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-white tracking-tight tabular-nums">
                      {Math.min(activeMembers, 30)} / 30
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-black/40 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-purple-500 to-fuchsia-400"
                          style={{ width: `${memberPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-purple-200">
                        {memberPct}%
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Ranking Anggota Club Card */}
              <section className="rounded-2xl bg-[#160e29]/85 border border-purple-400/25 backdrop-blur-md p-4 sm:p-5 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
                    <h2 className="text-sm sm:text-base font-bold text-white">
                      {rankingMode === "top" ? "Ranking Anggota Club" : "10 Member Terbawah"}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setRankingMode((m) => (m === "top" ? "bottom10" : "top"))
                      }
                      className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-purple-400/25 text-[11px] font-medium text-purple-200 transition-colors cursor-pointer"
                    >
                      {rankingMode === "top" ? "Lihat 10 Terbawah" : "Lihat Top Ranking"}
                    </button>
                    {rankingMode === "top" && (
                      <button
                        type="button"
                        onClick={() => setShowAllRanking((v) => !v)}
                        className="px-3 py-1 rounded-full bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400/35 text-[11px] font-semibold text-purple-100 transition-colors cursor-pointer"
                      >
                        {showAllRanking ? "Tutup" : "Lihat Semua →"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs sm:text-sm text-left">
                    <thead>
                      <tr className="border-b border-purple-400/20 text-purple-200/70 text-[11px] uppercase">
                        <th className="py-2 px-2 w-8">#</th>
                        <th className="py-2 px-2">Nama</th>
                        <th className="py-2 px-2 text-center">Status</th>
                        <th className="py-2 px-2 text-right">
                          {rankingMode === "top" ? "Monthly Gain" : "Avg 3 Bln"}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedRanking.map((item, idx) => {
                        const m = item.member;
                        const exactGain =
                          m.monthlyGainExact ??
                          Math.round((m.monthlyGains.month1 ?? 0) * 1_000_000);
                        const isActiveRow = m.isActive ?? (m.monthlyGains.month1 ?? 0) > 0;

                        return (
                          <tr
                            key={m.id}
                            onClick={() => handleSelectMember(m.ign, true)}
                            className="border-b border-purple-400/10 last:border-b-0 hover:bg-purple-500/10 cursor-pointer transition-colors"
                          >
                            <td className="py-2.5 px-2 text-purple-200/80 font-semibold">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-2 font-semibold text-white max-w-[140px] sm:max-w-none truncate">
                              {m.ign}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              {rankingMode === "top" ? (
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                    isActiveRow
                                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/35"
                                      : "bg-neutral-700/40 text-neutral-400 border border-neutral-600/30"
                                  }`}
                                >
                                  {isActiveRow ? "Active" : "Inactive"}
                                </span>
                              ) : (
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    item.overallStatus.tone === "pass"
                                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/35"
                                      : item.overallStatus.tone === "warning"
                                      ? "bg-amber-500/20 text-amber-300 border-amber-500/35"
                                      : "bg-rose-500/20 text-rose-300 border-rose-500/35"
                                  }`}
                                >
                                  {item.overallStatus.label}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-right font-semibold text-purple-100 tabular-nums">
                              {rankingMode === "top"
                                ? formatNumberID(exactGain)
                                : `${formatOneDecimal(item.avgFans)}M`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {/* TAB: MEMBER (Semua Member sesuai layout tabel) */}
          {activeNav === "member" && (
            <section
              aria-label="Semua Member"
              className="rounded-2xl bg-[#160e29]/90 border border-purple-400/30 backdrop-blur-md p-4 sm:p-6 shadow-2xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-white leading-tight">
                    Semua Member
                  </h2>
                  <p className="text-xs text-purple-200/75">
                    {allMembers.length} anggota terdaftar · Min. Daily Gain{" "}
                    <span className="font-semibold text-purple-100">
                      {formatNumberID(minDailyFans)}
                    </span>{" "}
                    (di bawah batas ditandai merah)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="w-3.5 h-3.5 text-purple-300 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Cari member..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/10 border border-purple-400/30 text-xs text-white placeholder-purple-300/50 focus:outline-none focus:border-purple-400"
                    />
                  </div>
                  <a
                    href={`/api/club-data/export-csv?period=${encodeURIComponent(periodMode)}`}
                    download
                    title="Download laporan fans per hari dalam format CSV"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/40 text-xs font-bold text-white shadow-sm transition-all whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download CSV
                  </a>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-xs sm:text-sm text-left">
                  <thead>
                    <tr className="border-b border-purple-400/25 text-purple-200/70 text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-2.5">RANK</th>
                      <th className="py-2.5 px-2.5">MEMBER</th>
                      <th className="py-2.5 px-2.5">STATUS</th>
                      <th className="py-2.5 px-2.5 text-right">MONTHLY GAIN</th>
                      <th className="py-2.5 px-2.5 text-right">TODAY</th>
                      <th className="py-2.5 px-2.5 text-right">DAILY GAIN</th>
                      <th className="py-2.5 px-2.5 text-right">PROGRESS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankedMembers
                      .filter((item) =>
                        memberSearch.trim()
                          ? (item.member.normalizedIgn ?? normalizeSearchText(item.member.ign)).includes(
                              normalizeSearchText(memberSearch)
                            ) || (item.member.trainerId ?? "").includes(memberSearch.trim())
                          : true
                      )
                      .map((item, idx) => {
                        const m = item.member;
                        const monthlyExact =
                          m.monthlyGainExact ??
                          Math.round((m.monthlyGains.month1 ?? 0) * 1_000_000);
                        const todayVal = m.todayGain ?? 0;
                        const dailyVal = m.dailyGain ?? 0;
                        const isBelowMinDaily = dailyVal < minDailyFans;
                        const isActiveMember = m.isActive !== false;
                        const isMonthlyTargetMet = monthlyExact >= targetFans * 1_000_000;

                        return (
                          <tr
                            key={m.id}
                            onClick={() => handleSelectMember(m.ign, true)}
                            className="border-b border-purple-400/10 last:border-b-0 hover:bg-purple-500/15 cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-2.5 text-blue-300 font-bold">
                              #{idx + 1}
                            </td>
                            <td className="py-3 px-2.5">
                              <div className="font-bold text-white leading-tight">
                                {m.ign}
                              </div>
                              {m.trainerId && (
                                <div className="text-[11px] text-purple-300/60 mt-0.5 tabular-nums">
                                  ID {m.trainerId}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-2.5">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  isActiveMember
                                    ? "bg-indigo-500/20 text-indigo-200 border-indigo-400/35"
                                    : "bg-rose-500/20 text-rose-300 border-rose-500/35"
                                }`}
                              >
                                {isActiveMember ? "Active" : "Left"}
                              </span>
                            </td>
                            <td className="py-3 px-2.5 text-right font-extrabold text-white tabular-nums">
                              {formatNumberID(monthlyExact)}
                            </td>
                            <td className="py-3 px-2.5 text-right text-purple-100/90 tabular-nums">
                              {formatNumberID(todayVal)}
                            </td>
                            <td
                              className={`py-3 px-2.5 text-right tabular-nums ${
                                isBelowMinDaily
                                  ? "text-rose-400 font-bold"
                                  : "text-purple-100/90"
                              }`}
                            >
                              {formatNumberID(dailyVal)}
                            </td>
                            <td className="py-3 px-2.5 text-right">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                                  isMonthlyTargetMet
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35"
                                    : "bg-amber-500/15 text-amber-300 border-amber-500/35"
                                }`}
                              >
                                {isMonthlyTargetMet ? "Target tercapai" : "Di bawah target"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* TAB: CLUB PROGRESS (Bottom 10, Review Last 3 Month & Import) */}
          {activeNav === "progress" && (
            <ClubAdminPanel
              circleId={circleId}
              circleName={circleName}
              targetFans={targetFans}
              source={source}
              lastSyncedAt={lastSyncedAt}
              totalMembers={totalMembers}
              bottom10={bottom10}
              monthLabels={monthLabels}
              onSelectMember={(ign) => handleSelectMember(ign, true)}
              onSync={handleSync}
              onImport={handleImport}
              syncing={syncing}
              statusMessage={statusMessage}
              defaultOpen
              initialSubTab={progressSubTab}
              reviewContent={
                <div ref={reviewSectionRef} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                        Review Last 3 Month
                      </h3>
                      <p className="text-[11px] sm:text-xs text-purple-200/75">
                        Pilih nama akun untuk cek otomatis atau klik kolom untuk simulasi
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleQuickSync}
                        disabled={syncing}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                        {syncing ? "Syncing..." : "Sync Data"}
                      </button>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                      >
                        Reset Data
                      </button>
                    </div>
                  </div>

                  {/* Period Mode Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 border border-purple-400/20 px-2.5 py-2">
                    <span className="text-[11px] text-purple-200/80 font-medium">
                      Periode ({monthLabels.month3}–{monthLabels.month1}):
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPeriodMode("completed")}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                          periodMode === "completed"
                            ? "bg-purple-600 text-white shadow-sm"
                            : "bg-white/5 text-purple-200/75 hover:bg-white/10"
                        }`}
                      >
                        3 Bulan Selesai Terakhir
                      </button>
                      <button
                        type="button"
                        onClick={() => setPeriodMode("current")}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                          periodMode === "current"
                            ? "bg-purple-600 text-white shadow-sm"
                            : "bg-white/5 text-purple-200/75 hover:bg-white/10"
                        }`}
                      >
                        Termasuk Bulan Berjalan
                      </button>
                    </div>
                  </div>

                  {/* Table 1: Account & Summary */}
                  <table className="w-full border-collapse border border-purple-400/35 text-xs sm:text-sm table-fixed rounded-lg overflow-hidden">
                    <colgroup>
                      <col className="w-[38%]" />
                      <col className="w-[31%]" />
                      <col className="w-[31%]" />
                    </colgroup>
                    <tbody>
                      <tr>
                        <td className="border border-purple-400/30 bg-purple-600/30 px-2.5 py-2.5 font-bold text-purple-100">
                          IGN (Account)
                        </td>
                        <td
                          colSpan={2}
                          className="border border-purple-400/30 bg-purple-600/20 p-0 relative"
                        >
                          <div ref={dropdownRef} className="relative w-full h-full">
                            <div className="flex items-center">
                              <Search className="w-3.5 h-3.5 text-purple-300 ml-2.5 shrink-0" />
                              <input
                                type="text"
                                value={accountQuery}
                                onFocus={() => setDropdownOpen(true)}
                                onChange={(e) => {
                                  setAccountQuery(e.target.value);
                                  setDropdownOpen(true);
                                  setHighlightedIdx(-1);
                                }}
                                onKeyDown={handleKeyDown}
                                placeholder="Nama Akun"
                                aria-label="Nama Akun"
                                autoComplete="off"
                                className="w-full min-w-0 bg-transparent px-2 py-2.5 text-center font-semibold text-white placeholder-purple-300/50 focus:outline-none"
                              />
                            </div>

                            {dropdownOpen && (
                              <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl bg-[#1a1033] border border-purple-400/40 shadow-2xl">
                                {loadingSuggestions && suggestions.length === 0 ? (
                                  <div className="px-3 py-2.5 text-xs text-purple-300 text-center">
                                    Mencari anggota...
                                  </div>
                                ) : suggestions.length === 0 ? (
                                  <div className="px-3 py-2.5 text-xs text-purple-300 text-center">
                                    Akun tidak ditemukan
                                  </div>
                                ) : (
                                  suggestions.map((m, idx) => (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={() => handleSelectMember(m.ign)}
                                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between border-b border-purple-400/15 last:border-b-0 cursor-pointer ${
                                        idx === highlightedIdx
                                          ? "bg-purple-600/40 text-white font-semibold"
                                          : "hover:bg-purple-500/20 text-purple-100"
                                      }`}
                                    >
                                      <span className="truncate font-medium">{m.ign}</span>
                                      <span className="text-[11px] text-purple-300 ml-2 shrink-0">
                                        Avg {formatOneDecimal(calculateAverageFans(m.monthlyGains))}M
                                      </span>
                                    </button>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>

                      <tr>
                        <td className="border border-purple-400/30 bg-white/5 px-2.5 py-2 text-purple-100 font-medium">
                          target fans
                        </td>
                        <td className="border border-purple-400/30 bg-white/10 p-0">
                          <input
                            type="number"
                            min={1}
                            step="0.1"
                            value={targetInput}
                            onChange={(e) => handleTargetChange(e.target.value)}
                            aria-label="Target Fans"
                            className="w-full min-w-0 bg-transparent px-2 py-2 text-center font-semibold text-white focus:outline-none focus:bg-purple-500/20"
                          />
                        </td>
                        <td className="border border-purple-400/30 bg-purple-600/30 px-2.5 py-2 text-center font-bold text-purple-100">
                          status
                        </td>
                      </tr>

                      <tr>
                        <td className="border border-purple-400/30 bg-white/5 px-2.5 py-2 text-purple-100 font-medium">
                          avg fans
                        </td>
                        <td className="border border-purple-400/30 bg-white/5 px-2 py-2 text-center font-semibold text-white">
                          {formatOneDecimal(avgFans)}
                        </td>
                        <td
                          rowSpan={2}
                          className={`border border-purple-400/30 px-1.5 py-2 text-center font-extrabold text-sm sm:text-base tracking-wide align-middle transition-colors ${getOverallCellClasses(
                            overallStatus.tone
                          )}`}
                        >
                          {overallStatus.label}
                        </td>
                      </tr>

                      <tr>
                        <td className="border border-purple-400/30 bg-white/5 px-2.5 py-2 text-purple-100 font-medium">
                          % target
                        </td>
                        <td className="border border-purple-400/30 bg-white/5 px-2 py-2 text-center font-semibold text-white">
                          {formatOneDecimal(pctTarget)}%
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Table 2: 3-Month Breakdown */}
                  <table className="w-full border-collapse border border-purple-400/35 text-xs sm:text-sm table-fixed">
                    <colgroup>
                      <col className="w-[38%]" />
                      <col className="w-[31%]" />
                      <col className="w-[31%]" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th className="border border-purple-400/30 bg-purple-600/30 px-2.5 py-2 text-center font-bold text-purple-100">
                          month
                        </th>
                        <th className="border border-purple-400/30 bg-purple-600/30 px-2.5 py-2 text-center font-bold text-purple-100">
                          gain/fans
                        </th>
                        <th className="border border-purple-400/30 bg-purple-600/30 px-2.5 py-2 text-center font-bold text-purple-100">
                          status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthRows.map((row) => {
                        const val = gains[row.key];
                        const flag = monthlyStatuses?.[row.key];
                        const mStatus = getMonthStatus(val, targetFans, flag);
                        const isEmpty = val === null || val === 0;

                        return (
                          <tr key={row.num}>
                            <td className="border border-purple-400/30 bg-white/5 px-2.5 py-2 text-center font-medium text-purple-100 whitespace-nowrap">
                              <span>{row.num}</span>
                              <span className="ml-1 text-[10px] sm:text-[11px] text-purple-300/70">
                                ({row.label})
                              </span>
                            </td>
                            <td className="border border-purple-400/30 bg-white/10 p-0">
                              <input
                                type="number"
                                min={0}
                                step="0.1"
                                value={gainInputs[row.key]}
                                placeholder={flag === "left" ? "LEFT" : "0"}
                                onChange={(e) => handleGainChange(row.key, e.target.value)}
                                aria-label={`Gain fans bulan ${row.num}`}
                                className={`w-full min-w-0 bg-transparent px-2 py-2 text-center font-medium focus:outline-none focus:bg-purple-500/20 ${
                                  isEmpty
                                    ? "text-purple-300/50 placeholder-purple-300/40"
                                    : "text-white"
                                }`}
                              />
                            </td>
                            <td
                              className={`border border-purple-400/30 px-2 py-2 text-center transition-colors ${getMonthBadgeClasses(
                                mStatus.tone
                              )}`}
                            >
                              {mStatus.label}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Auto Bottom 3 Accounts */}
                  {bottom3.length > 0 && (
                    <div className="rounded-xl bg-[#110a22]/80 border border-rose-500/25 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-rose-300">
                          Bottom 3 Accounts ({monthLabels.month3}–{monthLabels.month1})
                        </span>
                        <span className="text-[11px] text-purple-300/70">
                          Klik untuk cek detail
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {bottom3.map((item, idx) => (
                          <button
                            key={item.member.id}
                            type="button"
                            onClick={() => handleSelectMember(item.member.ign)}
                            className="text-left rounded-lg bg-white/5 hover:bg-purple-500/20 border border-purple-400/20 px-2.5 py-2 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-bold text-rose-300">
                                #{idx + 1}
                              </span>
                              <span className="text-[10px] font-bold text-purple-200 tabular-nums">
                                {formatOneDecimal(item.avgFans)}M ({formatOneDecimal(item.pctTarget)}%)
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-white truncate mt-0.5">
                              {item.member.ign}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-purple-200/65">
                    <span>*Klik kolom untuk simulasi (tidak menimpa file JSON asli)</span>
                    {lastSyncedAt && (
                      <span>
                        Auto-sync 10 menit · Sync terakhir:{" "}
                        {new Intl.DateTimeFormat("id-ID", {
                          dateStyle: "short",
                          timeStyle: "short",
                        }).format(new Date(lastSyncedAt))}
                      </span>
                    )}
                  </div>
                </div>
              }
            />
          )}

          {/* TAB: ACHIEVEMENTS (Top 3 Club & Milestones) */}
          {activeNav === "achievements" && (
            <section className="rounded-2xl bg-[#160e29]/90 border border-purple-400/30 backdrop-blur-md p-4 sm:p-6 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    Top 3 Anggota Club ({monthLabels.month1})
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-purple-600/30 border border-purple-400/35 text-xs font-semibold text-purple-100">
                  Club Rank #{monthlyRank} Global
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {rankedMembers.slice(0, 3).map((item, idx) => {
                  const m = item.member;
                  const exactGain =
                    m.monthlyGainExact ??
                    Math.round((m.monthlyGains.month1 ?? 0) * 1_000_000);
                  const badgeStyle =
                    idx === 0
                      ? "from-amber-500/25 to-yellow-600/15 border-amber-400/50 text-amber-300"
                      : idx === 1
                      ? "from-slate-400/20 to-slate-500/10 border-slate-300/40 text-slate-200"
                      : "from-orange-600/25 to-amber-700/15 border-orange-400/45 text-orange-300";

                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectMember(m.ign, true)}
                      className={`text-left p-4 rounded-2xl bg-gradient-to-br ${badgeStyle} border backdrop-blur-md hover:scale-[1.01] transition-transform cursor-pointer`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider">
                          #{idx + 1} {idx === 0 ? "MVP" : idx === 1 ? "Runner Up" : "3rd Place"}
                        </span>
                        <Award className="w-4 h-4" />
                      </div>
                      <p className="text-sm sm:text-base font-extrabold text-white truncate">
                        {m.ign}
                      </p>
                      <p className="text-xs text-emerald-300 font-bold mt-1 tabular-nums">
                        +{formatNumberID(exactGain)} Fans
                      </p>
                      <p className="text-[11px] text-purple-200/75 mt-1 tabular-nums">
                        Total: {formatNumberID(m.totalFans ?? 0)}
                      </p>
                      <p className="text-[11px] text-purple-200/75 tabular-nums">
                        Avg 3 Bln: {formatOneDecimal(item.avgFans)}M
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* TAB: ABOUT UMA TAIDA */}
          {activeNav === "about" && (
            <section className="rounded-2xl bg-[#160e29]/90 border border-purple-400/30 backdrop-blur-md p-5 shadow-xl space-y-3 text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <Info className="w-5 h-5 text-purple-300" />
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Tentang {circleName}
                </h2>
              </div>
              <p className="text-purple-100/90 leading-relaxed">{clubComment}</p>
              <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
                <div className="p-3 rounded-xl bg-white/5 border border-purple-400/20">
                  <span className="text-purple-300/80 block">Leader</span>
                  <span className="font-bold text-white">{leaderName}</span>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-purple-400/20">
                  <span className="text-purple-300/80 block">Circle ID</span>
                  <span className="font-bold text-white">{circleId}</span>
                </div>
              </div>

              {/* Pengaturan Minimal Daily Gain */}
              <div className="p-3.5 rounded-xl bg-white/5 border border-purple-400/25 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label
                      htmlFor="min-daily-fans-input"
                      className="text-xs font-bold text-white block"
                    >
                      Minimal Pendapatan Fans Per Hari (Juta)
                    </label>
                    <p className="text-[11px] text-purple-200/70">
                      Jika Daily Gain di bawah batas ini ({formatNumberID(minDailyFans)} fans), angka akan berwarna merah di halaman Member.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="min-daily-fans-input"
                      type="number"
                      min={0}
                      step="0.5"
                      value={minDailyInput}
                      onChange={(e) => handleMinDailyChange(e.target.value)}
                      className="w-24 px-2.5 py-1.5 rounded-lg bg-[#110a22] border border-purple-400/35 text-center text-xs font-bold text-white focus:outline-none focus:border-purple-400"
                    />
                    <span className="text-xs font-semibold text-purple-200">Juta/hari</span>
                  </div>
                </div>
              </div>

              <a
                href={`https://uma.moe/circles/${circleId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300 hover:text-purple-200 underline"
              >
                Buka halaman resmi di uma.moe →
              </a>
            </section>
          )}

          {/* Glowing Bottom Milestone Banner */}
          <footer className="mt-1 mb-4">
            <div className="rounded-2xl bg-gradient-to-r from-purple-900/75 via-fuchsia-900/65 to-rose-900/75 border border-purple-400/35 px-4 py-3 text-center shadow-[0_0_25px_rgba(168,85,247,0.25)] backdrop-blur-md">
              <p className="text-xs sm:text-sm font-bold text-purple-100 tracking-wide">
                ✨ Bersama, kita menuju 4,5 Miliar! ✨
              </p>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
