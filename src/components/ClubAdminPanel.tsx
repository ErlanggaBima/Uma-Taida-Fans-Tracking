"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Upload,
  AlertTriangle,
  Users,
  Settings2,
} from "lucide-react";
import { MemberSummary, MonthLabels } from "@/types/club";
import { formatOneDecimal } from "@/lib/calculations";

interface ClubAdminPanelProps {
  circleId: string;
  circleName: string;
  targetFans: number;
  source: "uma.moe" | "imported" | "demo" | "data-json";
  lastSyncedAt: string;
  totalMembers: number;
  bottom10: MemberSummary[];
  monthLabels: MonthLabels;
  onSelectMember: (ign: string) => void;
  onSync: (circleId: string, apiKey: string, targetFans: number) => Promise<void>;
  onImport: (
    rawText: string,
    format: "json" | "csv",
    circleName: string,
    circleId: string
  ) => Promise<void>;
  syncing: boolean;
  statusMessage: { type: "ok" | "error" | "info"; text: string } | null;
  defaultOpen?: boolean;
  reviewContent?: React.ReactNode;
  initialSubTab?: "bottom3" | "review" | "import";
}

export default function ClubAdminPanel({
  circleId,
  circleName,
  targetFans,
  source,
  lastSyncedAt,
  totalMembers,
  bottom10,
  monthLabels,
  onSelectMember,
  onSync,
  onImport,
  syncing,
  statusMessage,
  defaultOpen = false,
  reviewContent,
  initialSubTab = "bottom3",
}: ClubAdminPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [activeTab, setActiveTab] = useState<"bottom3" | "review" | "import">(initialSubTab);
  const [inputCircleId, setInputCircleId] = useState(circleId);
  const [inputApiKey, setInputApiKey] = useState("");
  const [inputTarget, setInputTarget] = useState(String(targetFans));

  useEffect(() => {
    setActiveTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    setInputCircleId(circleId);
  }, [circleId]);

  useEffect(() => {
    setInputTarget(String(targetFans));
  }, [targetFans]);

  const [importFormat, setImportFormat] = useState<"csv" | "json">("csv");
  const [importCircleName, setImportCircleName] = useState(circleName);
  const [importText, setImportText] = useState("");

  const formattedSyncTime = lastSyncedAt
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(lastSyncedAt))
    : "-";

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    if (file.name.toLowerCase().endsWith(".json")) {
      setImportFormat("json");
    } else if (file.name.toLowerCase().endsWith(".csv")) {
      setImportFormat("csv");
    }
  };

  return (
    <div className="w-full max-w-[660px]">
      {!defaultOpen && (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 rounded-xl bg-[#160e29]/85 hover:bg-[#1f1338] border border-purple-400/25 text-purple-200 text-xs font-medium transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Settings2 className="w-3.5 h-3.5 text-purple-300 shrink-0" />
            <span className="truncate">Club Panel &amp; Bottom 10 ({totalMembers} anggota)</span>
            <span className="px-1.5 py-0.5 rounded bg-purple-900/60 text-[10px] text-purple-200 uppercase shrink-0">
              {source}
            </span>
          </span>
          <span className="flex items-center gap-2 text-purple-300/70 shrink-0">
            <span className="hidden sm:inline">Update: {formattedSyncTime}</span>
            {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>
      )}

      {open && (
        <div className="rounded-2xl bg-[#160e29]/90 border border-purple-400/30 backdrop-blur-md p-3.5 sm:p-5 text-neutral-200 shadow-xl">
          {/* Tabs */}
          <div className="flex gap-1 mb-3 bg-[#0c0c0c] p-1 rounded-lg border border-neutral-800/80">
            <button
              type="button"
              onClick={() => setActiveTab("bottom3")}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 sm:px-2 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === "bottom3"
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              Bottom 10
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("review")}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 sm:px-2 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === "review"
                  ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white"
                  : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              Review Last 3 Month
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("import")}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 sm:px-2 rounded-md text-[11px] sm:text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === "import"
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              Import
            </button>
          </div>

          {statusMessage && (
            <div
              className={`mb-3 px-3 py-2 rounded-lg text-xs border ${
                statusMessage.type === "error"
                  ? "bg-red-950/50 border-red-800/60 text-red-300"
                  : statusMessage.type === "ok"
                  ? "bg-emerald-950/50 border-emerald-800/60 text-emerald-300"
                  : "bg-blue-950/50 border-blue-800/60 text-blue-300"
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {/* Tab 1: Bottom 10 Accounts Table */}
          {activeTab === "bottom3" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-neutral-400">
                <span>10 Anggota rata-rata terendah (Target: {targetFans}M)</span>
                <span>Klik baris untuk cek</span>
              </div>
              {bottom10.length === 0 ? (
                <p className="text-xs text-neutral-500 py-3 text-center">
                  Belum ada data anggota.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-neutral-800">
                  <table className="w-full min-w-[380px] border-collapse text-[11px] text-left">
                    <thead>
                      <tr className="bg-[#1c1c1c] text-neutral-400 border-b border-neutral-800">
                        <th className="py-2 px-2 text-center font-semibold">#</th>
                        <th className="py-2 px-2 font-semibold">IGN</th>
                        <th className="py-2 px-1.5 text-right font-semibold">{monthLabels.month3}</th>
                        <th className="py-2 px-1.5 text-right font-semibold">{monthLabels.month2}</th>
                        <th className="py-2 px-1.5 text-right font-semibold">{monthLabels.month1}</th>
                        <th className="py-2 px-2 text-right font-semibold">Avg</th>
                        <th className="py-2 px-2 text-center font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bottom10.map((item, idx) => {
                        const g = item.member.monthlyGains;
                        const isTop3Risk = idx < 3;
                        return (
                          <tr
                            key={item.member.id}
                            onClick={() => onSelectMember(item.member.ign)}
                            className="border-b border-neutral-800/70 last:border-b-0 hover:bg-[#222222] cursor-pointer transition-colors"
                          >
                            <td className="py-1.5 px-2 text-center">
                              <span
                                className={`inline-flex w-4 h-4 rounded-full items-center justify-center text-[10px] font-bold ${
                                  isTop3Risk
                                    ? "bg-red-950 text-red-300 border border-red-800/70"
                                    : "bg-neutral-800 text-neutral-300"
                                }`}
                              >
                                {idx + 1}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 font-medium text-white max-w-[115px] truncate">
                              {item.member.ign}
                            </td>
                            <td className="py-1.5 px-1.5 text-right text-neutral-300 tabular-nums">
                              {g.month3 !== null ? formatOneDecimal(g.month3) : "-"}
                            </td>
                            <td className="py-1.5 px-1.5 text-right text-neutral-300 tabular-nums">
                              {g.month2 !== null ? formatOneDecimal(g.month2) : "-"}
                            </td>
                            <td className="py-1.5 px-1.5 text-right text-neutral-300 tabular-nums">
                              {g.month1 !== null ? formatOneDecimal(g.month1) : "-"}
                            </td>
                            <td className="py-1.5 px-2 text-right font-semibold text-white tabular-nums">
                              {formatOneDecimal(item.avgFans)}
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  item.overallStatus.tone === "pass"
                                    ? "bg-emerald-950 text-emerald-300 border border-emerald-800"
                                    : item.overallStatus.tone === "warning"
                                    ? "bg-amber-950 text-amber-300 border border-amber-800"
                                    : item.overallStatus.tone === "danger"
                                    ? "bg-red-950 text-red-300 border border-red-800"
                                    : "bg-neutral-800 text-neutral-400"
                                }`}
                              >
                                {item.overallStatus.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Review Last 3 Month */}
          {activeTab === "review" && (
            <div className="space-y-3">{reviewContent}</div>
          )}

          {/* Tab 3: Import Fallback */}
          {activeTab === "import" && (
            <div className="space-y-2.5 text-xs">
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-950/30 border border-amber-800/40 text-amber-200/90 text-[11px]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  Jika <code className="text-amber-300">uma.moe</code> memblokir request otomatis,
                  impor daftar anggota via CSV (<code className="text-amber-300">ign,m3,m2,m1</code>)
                  atau JSON.
                </span>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap gap-2">
                <select
                  value={importFormat}
                  onChange={(e) => setImportFormat(e.target.value as "csv" | "json")}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0c0c0c] border border-neutral-800 text-base sm:text-xs text-white"
                >
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                </select>
                <input
                  type="text"
                  value={importCircleName}
                  onChange={(e) => setImportCircleName(e.target.value)}
                  placeholder="Nama Club (opsional)"
                  className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-lg bg-[#0c0c0c] border border-neutral-800 text-base sm:text-xs text-white placeholder-neutral-600"
                />
                <label className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 cursor-pointer flex items-center gap-1.5 shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  Pilih File
                  <input
                    type="file"
                    accept=".csv,.json,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={
                  importFormat === "csv"
                    ? "ign,month3,month2,month1\nKitasanBlack99,118.4,124.2,131.0\nGoldShipEnjoyer,68.4,61.0,58.2"
                    : '[{"ign":"KitasanBlack99","monthlyGains":[118.4,124.2,131.0]}]'
                }
                className="w-full p-2.5 rounded-lg bg-[#0c0c0c] border border-neutral-800 text-base sm:text-[11px] text-white font-mono placeholder-neutral-600 focus:outline-none focus:border-blue-500"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={syncing || !importText.trim()}
                  onClick={() =>
                    onImport(importText, importFormat, importCircleName, inputCircleId)
                  }
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold transition-colors cursor-pointer"
                >
                  Import Data Club
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
