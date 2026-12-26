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
  source: "uma.moe" | "imported" | "demo";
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
}: ClubAdminPanelProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"bottom3" | "settings" | "import">("bottom3");
  const [inputCircleId, setInputCircleId] = useState(circleId);
  const [inputApiKey, setInputApiKey] = useState("");
  const [inputTarget, setInputTarget] = useState(String(targetFans));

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
    <div className="w-full max-w-[480px] mt-3">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#161616] hover:bg-[#1f1f1f] border border-neutral-800 text-neutral-300 text-xs font-medium transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Settings2 className="w-3.5 h-3.5 text-neutral-400" />
          <span>Club Panel &amp; Bottom 10 ({totalMembers} anggota)</span>
          <span className="px-1.5 py-0.5 rounded bg-neutral-800 text-[10px] text-neutral-400 uppercase">
            {source}
          </span>
        </span>
        <span className="flex items-center gap-2 text-neutral-500">
          <span className="hidden sm:inline">Update: {formattedSyncTime}</span>
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="mt-2 rounded-2xl bg-[#141414] border border-neutral-800 p-4 text-neutral-200 shadow-xl">
          {/* Tabs */}
          <div className="flex gap-1.5 mb-3 bg-[#0c0c0c] p-1 rounded-lg border border-neutral-800/80">
            <button
              type="button"
              onClick={() => setActiveTab("bottom3")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "bottom3"
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Bottom 10
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("settings")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "settings"
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Sync &amp; Circle
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("import")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeTab === "import"
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:text-neutral-200"
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Import Fallback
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
                  <table className="w-full border-collapse text-[11px] text-left">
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

          {/* Tab 2: Sync & Circle Settings */}
          {activeTab === "settings" && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-neutral-400 mb-1">
                  Circle ID (dari <code className="text-neutral-300">uma.moe/circles/[ID]</code>)
                </label>
                <input
                  type="text"
                  value={inputCircleId}
                  onChange={(e) => setInputCircleId(e.target.value)}
                  placeholder="Contoh: 12345 atau demo-club"
                  className="w-full px-3 py-2 rounded-lg bg-[#0c0c0c] border border-neutral-800 text-white placeholder-neutral-600 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-neutral-400 mb-1">Target Fans (Juta)</label>
                  <input
                    type="number"
                    min={1}
                    step="0.1"
                    value={inputTarget}
                    onChange={(e) => setInputTarget(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0c0c0c] border border-neutral-800 text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-neutral-400 mb-1">uma.moe API Key (Opsional)</label>
                  <input
                    type="password"
                    value={inputApiKey}
                    onChange={(e) => setInputApiKey(e.target.value)}
                    placeholder="Dari Account Settings"
                    className="w-full px-3 py-2 rounded-lg bg-[#0c0c0c] border border-neutral-800 text-white placeholder-neutral-600 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-neutral-500">
                  Terakhir sync: {formattedSyncTime}
                </span>
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() =>
                    onSync(
                      inputCircleId.trim() || "demo-club",
                      inputApiKey,
                      Number(inputTarget) || 90
                    )
                  }
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                  {syncing ? "Menyinkronkan..." : "Sync Data"}
                </button>
              </div>
            </div>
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

              <div className="flex gap-2">
                <select
                  value={importFormat}
                  onChange={(e) => setImportFormat(e.target.value as "csv" | "json")}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0c0c0c] border border-neutral-800 text-white"
                >
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                </select>
                <input
                  type="text"
                  value={importCircleName}
                  onChange={(e) => setImportCircleName(e.target.value)}
                  placeholder="Nama Club (opsional)"
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0c0c0c] border border-neutral-800 text-white placeholder-neutral-600"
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
                className="w-full p-2.5 rounded-lg bg-[#0c0c0c] border border-neutral-800 text-white font-mono text-[11px] placeholder-neutral-600 focus:outline-none focus:border-blue-500"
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
