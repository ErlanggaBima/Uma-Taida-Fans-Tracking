"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ClubMember, MemberSummary, MonthLabels, MonthlyGains, StatusTone } from "@/types/club";
import {
  calculateAverageFans,
  calculateTargetPercentage,
  formatOneDecimal,
  getMonthStatus,
  getOverallStatus,
  hasAnyMonthData,
  toNumberOrNull,
} from "@/lib/calculations";
import ClubAdminPanel from "@/components/ClubAdminPanel";

interface MembersApiResponse {
  circleId: string;
  circleName: string;
  targetFans: number;
  source: "uma.moe" | "imported" | "demo";
  lastSyncedAt: string;
  monthLabels: MonthLabels;
  totalMembers: number;
  members: ClubMember[];
  bottom3: MemberSummary[];
  bottom10: MemberSummary[];
}

function getMonthBadgeClasses(tone: StatusTone): string {
  switch (tone) {
    case "pass":
      return "bg-[#d1e7dd] text-[#0f5132] font-bold";
    case "below":
      return "bg-[#f8d7da] text-[#842029] font-bold";
    default:
      return "bg-white text-neutral-500";
  }
}

function getOverallCellClasses(tone: StatusTone): string {
  switch (tone) {
    case "pass":
      return "bg-[#198754] text-white";
    case "warning":
      return "bg-[#d97706] text-white";
    case "danger":
      return "bg-[#c0392b] text-white";
    default:
      return "bg-[#1a1a1a] text-white";
  }
}

export default function FanTrackerApp() {
  const [accountQuery, setAccountQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [suggestions, setSuggestions] = useState<ClubMember[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const [targetFans, setTargetFans] = useState<number>(90);
  const [targetInput, setTargetInput] = useState<string>("90");

  const [gains, setGains] = useState<MonthlyGains>({
    month3: null,
    month2: null,
    month1: null,
  });
  const [gainInputs, setGainInputs] = useState<{
    month3: string;
    month2: string;
    month1: string;
  }>({
    month3: "",
    month2: "",
    month1: "",
  });

  const [circleId, setCircleId] = useState("528158136");
  const [circleName, setCircleName] = useState("Bottom 3 Accounts");
  const [source, setSource] = useState<"uma.moe" | "imported" | "demo">("demo");
  const [lastSyncedAt, setLastSyncedAt] = useState("");
  const [totalMembers, setTotalMembers] = useState(0);
  const [bottom10, setBottom10] = useState<MemberSummary[]>([]);
  const [monthLabels, setMonthLabels] = useState<MonthLabels>({
    month3: "M-3",
    month2: "M-2",
    month1: "M-1",
  });

  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "ok" | "error" | "info";
    text: string;
  } | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchClubOverview = async (q = "") => {
    setLoadingSuggestions(true);
    try {
      const res = await fetch(`/api/members?q=${encodeURIComponent(q)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as MembersApiResponse;
      setSuggestions(data.members);
      setCircleId(data.circleId);
      setCircleName(data.circleName);
      setSource(data.source);
      setLastSyncedAt(data.lastSyncedAt);
      setTotalMembers(data.totalMembers);
      setBottom10(data.bottom10 || data.bottom3 || []);
      setMonthLabels(data.monthLabels);
      setTargetFans(data.targetFans);
      setTargetInput(String(data.targetFans));
    } finally {
      setLoadingSuggestions(false);
    }
  };

  useEffect(() => {
    fetchClubOverview("");
  }, []);

  // Debounced real-time search for IGN autocomplete
  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const res = await fetch(`/api/members?q=${encodeURIComponent(accountQuery)}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as MembersApiResponse;
          setSuggestions(data.members);
        }
      } finally {
        setLoadingSuggestions(false);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [accountQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectMember = async (ignOrId: string) => {
    setDropdownOpen(false);
    setHighlightedIdx(-1);
    try {
      const res = await fetch(`/api/members/${encodeURIComponent(ignOrId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        member: ClubMember;
        monthLabels: MonthLabels;
      };
      const m = data.member;
      setAccountQuery(m.ign);
      setGains(m.monthlyGains);
      setGainInputs({
        month3: m.monthlyGains.month3 !== null ? String(m.monthlyGains.month3) : "",
        month2: m.monthlyGains.month2 !== null ? String(m.monthlyGains.month2) : "",
        month1: m.monthlyGains.month1 !== null ? String(m.monthlyGains.month1) : "",
      });
      if (data.monthLabels) {
        setMonthLabels(data.monthLabels);
      }
    } catch {
      // Fallback: ignore network glitch
    }
  };

  const handleGainChange = (key: keyof MonthlyGains, raw: string) => {
    setGainInputs((prev) => ({ ...prev, [key]: raw }));
    setGains((prev) => ({ ...prev, [key]: toNumberOrNull(raw) }));
  };

  const handleTargetChange = (raw: string) => {
    setTargetInput(raw);
    const parsed = Number(raw);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setTargetFans(parsed);
    }
  };

  const handleReset = () => {
    setAccountQuery("");
    setDropdownOpen(false);
    setHighlightedIdx(-1);
    setGains({ month3: null, month2: null, month1: null });
    setGainInputs({ month3: "", month2: "", month1: "" });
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
      const res = await fetch("/api/club/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText,
          format,
          circleName: newCircleName,
          circleId: newCircleId,
        }),
      });
      const json = (await res.json()) as { ok: boolean; message: string };
      setStatusMessage({
        type: json.ok ? "ok" : "error",
        text: json.message,
      });
      if (json.ok) {
        await fetchClubOverview(accountQuery);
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

  const avgFans = useMemo(() => calculateAverageFans(gains), [gains]);
  const pctTarget = useMemo(
    () => calculateTargetPercentage(avgFans, targetFans),
    [avgFans, targetFans]
  );
  const activeData = useMemo(() => hasAnyMonthData(gains), [gains]);
  const overallStatus = useMemo(
    () => getOverallStatus(pctTarget, activeData),
    [pctTarget, activeData]
  );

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

  return (
    <main
      className="relative min-h-screen bg-[#0a0a0a] bg-cover bg-center bg-fixed flex flex-col items-center justify-center px-4 py-8"
      style={{ backgroundImage: "url('/bg-uma.jpg')" }}
    >
      <div className="pointer-events-none fixed inset-0 bg-black/35" aria-hidden="true" />
      <div className="relative z-10 w-full flex flex-col items-center">
      {/* Main Card */}
      <section
        aria-label="Umamusume Club Fan Tracker"
        className="w-full max-w-[480px] bg-[#ececec] rounded-2xl p-6 sm:p-7 shadow-2xl"
      >
        {/* Header Title */}
        <header className="mb-4">
          <h1 className="text-xl sm:text-[22px] font-extrabold text-black leading-tight tracking-tight">
            Review Last 3 Month
          </h1>
          <p className="text-lg sm:text-[20px] font-extrabold text-black leading-tight tracking-tight">
            {circleName}
          </p>
        </header>

        {/* Table 1: Account & Summary */}
        <table className="w-full border-collapse border border-black text-sm table-fixed">
          <colgroup>
            <col className="w-[38%]" />
            <col className="w-[31%]" />
            <col className="w-[31%]" />
          </colgroup>
          <tbody>
            {/* Row 1: IGN (Account) + Autocomplete Input */}
            <tr>
              <td className="border border-black bg-[#cfe2ff] px-3 py-2 font-bold text-black">
                IGN (Account)
              </td>
              <td colSpan={2} className="border border-black bg-[#cfe2ff] p-0 relative">
                <div ref={dropdownRef} className="relative w-full h-full">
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
                    className="w-full h-full bg-transparent px-3 py-2 text-center font-semibold text-black placeholder-neutral-500 focus:outline-none focus:bg-[#bdd7ff] transition-colors"
                  />

                  {dropdownOpen && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-0.5 max-h-52 overflow-y-auto bg-white border border-black shadow-lg">
                      {loadingSuggestions && suggestions.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-neutral-500 text-center">
                          Mencari anggota...
                        </div>
                      ) : suggestions.length === 0 ? (
                        <div className="px-3 py-2 text-xs text-neutral-500 text-center">
                          Akun tidak ditemukan
                        </div>
                      ) : (
                        suggestions.map((m, idx) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handleSelectMember(m.ign)}
                            className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between border-b border-neutral-200 last:border-b-0 cursor-pointer ${
                              idx === highlightedIdx
                                ? "bg-[#cfe2ff] text-black font-semibold"
                                : "hover:bg-neutral-100 text-black"
                            }`}
                          >
                            <span className="truncate font-medium">{m.ign}</span>
                            <span className="text-[11px] text-neutral-500 ml-2 shrink-0">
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

            {/* Row 2: target fans | value | status header */}
            <tr>
              <td className="border border-black bg-white px-3 py-2 text-black font-medium">
                target fans
              </td>
              <td className="border border-black bg-white p-0">
                <input
                  type="number"
                  min={1}
                  step="0.1"
                  value={targetInput}
                  onChange={(e) => handleTargetChange(e.target.value)}
                  aria-label="Target Fans"
                  className="w-full h-full bg-white px-2 py-2 text-center font-semibold text-black focus:outline-none focus:bg-blue-50 transition-colors"
                />
              </td>
              <td className="border border-black bg-[#cfe2ff] px-3 py-2 text-center font-bold text-black">
                status
              </td>
            </tr>

            {/* Row 3: avg fans | calculated avg | merged overall status */}
            <tr>
              <td className="border border-black bg-white px-3 py-2 text-black font-medium">
                avg fans
              </td>
              <td className="border border-black bg-white px-2 py-2 text-center font-semibold text-black">
                {formatOneDecimal(avgFans)}
              </td>
              <td
                rowSpan={2}
                className={`border border-black px-2 py-2 text-center font-extrabold text-base tracking-wide align-middle transition-colors ${getOverallCellClasses(
                  overallStatus.tone
                )}`}
              >
                {overallStatus.label}
              </td>
            </tr>

            {/* Row 4: % target | calculated pct */}
            <tr>
              <td className="border border-black bg-white px-3 py-2 text-black font-medium">
                % target
              </td>
              <td className="border border-black bg-white px-2 py-2 text-center font-semibold text-black">
                {formatOneDecimal(pctTarget)}%
              </td>
            </tr>
          </tbody>
        </table>

        {/* Table 2: 3-Month Breakdown */}
        <table className="w-full border-collapse border border-black text-sm table-fixed mt-4">
          <colgroup>
            <col className="w-[38%]" />
            <col className="w-[31%]" />
            <col className="w-[31%]" />
          </colgroup>
          <thead>
            <tr>
              <th className="border border-black bg-[#cfe2ff] px-3 py-2 text-center font-bold text-black">
                month
              </th>
              <th className="border border-black bg-[#cfe2ff] px-3 py-2 text-center font-bold text-black">
                gain/fans
              </th>
              <th className="border border-black bg-[#cfe2ff] px-3 py-2 text-center font-bold text-black">
                status
              </th>
            </tr>
          </thead>
          <tbody>
            {monthRows.map((row) => {
              const val = gains[row.key];
              const mStatus = getMonthStatus(val, targetFans);
              const isEmpty = val === null || val === 0;

              return (
                <tr key={row.num}>
                  <td
                    title={`Bulan ${row.label}`}
                    className="border border-black bg-white px-3 py-2 text-center font-medium text-black"
                  >
                    <span>{row.num}</span>
                    <span className="ml-1.5 text-[11px] text-neutral-400 font-normal">
                      ({row.label})
                    </span>
                  </td>
                  <td className="border border-black bg-white p-0">
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={gainInputs[row.key]}
                      placeholder="0"
                      onChange={(e) => handleGainChange(row.key, e.target.value)}
                      aria-label={`Gain fans bulan ${row.num}`}
                      className={`w-full h-full bg-white px-2 py-2 text-center font-medium focus:outline-none focus:bg-blue-50 transition-colors ${
                        isEmpty ? "text-neutral-400 placeholder-neutral-400" : "text-black"
                      }`}
                    />
                  </td>
                  <td
                    className={`border border-black px-2 py-2 text-center transition-colors ${getMonthBadgeClasses(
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

        {/* Footer */}
        <footer className="mt-4 flex items-center justify-between gap-3">
          <p className="text-[11px] text-neutral-500 italic leading-snug">
            *Klik kolom putih/biru untuk mengisi data
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2 rounded-lg bg-[#e74c3c] hover:bg-[#d63c2d] active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer shrink-0"
          >
            Reset Data
          </button>
        </footer>
      </section>

      {/* Collapsible Minimalist Club Panel */}
      <ClubAdminPanel
        circleId={circleId}
        circleName={circleName}
        targetFans={targetFans}
        source={source}
        lastSyncedAt={lastSyncedAt}
        totalMembers={totalMembers}
        bottom10={bottom10}
        monthLabels={monthLabels}
        onSelectMember={handleSelectMember}
        onSync={handleSync}
        onImport={handleImport}
        syncing={syncing}
        statusMessage={statusMessage}
      />
      </div>
    </main>
  );
}
