import fs from "fs/promises";
import path from "path";
import {
  ClubData,
  ClubMember,
  MonthLabels,
  MonthlyGains,
  MonthlyStatuses,
  MonthStatusFlag,
  PeriodMode,
} from "@/types/club";

const DATA_DIR = path.join(process.cwd(), "data");
const MONTH_NAMES_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

interface RawExportCircle {
  circle_id?: number | string;
  name?: string;
  comment?: string;
  leader_name?: string;
  member_count?: number;
  last_updated?: string;
  monthly_rank?: number;
  monthly_point?: number;
  live_points?: number | null;
  live_rank?: number | null;
  last_live_update?: string | null;
}

interface RawExportMember {
  viewer_id?: string | number;
  trainer_id?: string | number;
  trainer_name?: string;
  name?: string;
  year?: number;
  month?: number;
  fan_count?: number;
  last_updated?: string;
  today_gain?: number;
  daily_gain?: number;
  monthly_gain?: number;
  isActive?: boolean;
  daily_fans?: number[] | string;
  daily_fans_raw?: number[] | string;
  next_month_start?: number;
}

interface RawExportFile {
  year?: number;
  month?: number;
  circle?: RawExportCircle;
  members?: RawExportMember[];
  history?: Array<{ date?: string; fan_count?: number }>;
}

interface ParsedMonthFile {
  filename: string;
  year: number;
  month: number;
  label: string;
  circle: RawExportCircle;
  members: Map<string, ParsedMemberMonth>;
  lastUpdated: string;
}

interface ParsedMemberMonth {
  viewerId: string;
  ign: string;
  gainMillions: number | null;
  gainExact: number;
  fanCount: number;
  todayGain: number;
  dailyGain: number;
  dailyDeltas: number[];
  status: MonthStatusFlag;
  lastUpdated: string;
}

export function normalizeSearchText(text: string): string {
  return text.normalize("NFKC").trim().toLowerCase();
}

function extractYearMonth(filename: string, raw: RawExportFile): { year: number; month: number } | null {
  if (typeof raw.year === "number" && typeof raw.month === "number" && raw.month >= 1 && raw.month <= 12) {
    return { year: raw.year, month: raw.month };
  }

  const firstMember = raw.members?.[0];
  if (
    firstMember &&
    typeof firstMember.year === "number" &&
    typeof firstMember.month === "number" &&
    firstMember.month >= 1 &&
    firstMember.month <= 12
  ) {
    return { year: firstMember.year, month: firstMember.month };
  }

  const fnMatch = filename.match(/(20\d{2})[_-](\d{1,2})/);
  if (fnMatch) {
    const year = Number(fnMatch[1]);
    const month = Number(fnMatch[2]);
    if (month >= 1 && month <= 12) {
      return { year, month };
    }
  }

  const historyDate = raw.history?.[1]?.date || raw.history?.[0]?.date;
  if (historyDate) {
    const dt = new Date(historyDate);
    if (!Number.isNaN(dt.getTime())) {
      const jst = new Date(dt.getTime() + 9 * 60 * 60 * 1000);
      return { year: jst.getUTCFullYear(), month: jst.getUTCMonth() + 1 };
    }
  }

  if (raw.circle?.last_updated) {
    const dt = new Date(raw.circle.last_updated);
    if (!Number.isNaN(dt.getTime())) {
      return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1 };
    }
  }

  return null;
}

/**
 * Hitung gain bulanan dengan aman dari array daily_fans:
 * - Abaikan angka 0 di akhir array (tanggal yang belum tercatat)
 * - Abaikan angka negatif di awal array (anggota baru pindah club di tengah bulan)
 * - Ambil selisih dari nilai positif (> 0) pertama hingga nilai positif (> 0) terakhir
 * - Konversi ke satuan juta (1 angka desimal)
 */
function toNumberArray(val?: number[] | string): number[] {
  if (Array.isArray(val)) return val;
  if (typeof val === "string" && val.trim().length > 0) {
    return val
      .trim()
      .split(/\s+/)
      .map((s) => Number(s))
      .filter((n) => Number.isFinite(n));
  }
  return [];
}

export function computeSafeMonthlyGain(member: RawExportMember): {
  gainMillions: number | null;
  gainExact: number;
  positiveDaysCount: number;
  trailingZeroCount: number;
} {
  const rawArr = toNumberArray(member.daily_fans_raw);
  const arr = rawArr.length > 0 ? rawArr : toNumberArray(member.daily_fans);

  if (arr.length === 0) {
    if (typeof member.monthly_gain === "number" && member.monthly_gain > 0) {
      return {
        gainMillions: Math.round((member.monthly_gain / 1_000_000) * 10) / 10,
        gainExact: member.monthly_gain,
        positiveDaysCount: 1,
        trailingZeroCount: 0,
      };
    }
    return { gainMillions: null, gainExact: 0, positiveDaysCount: 0, trailingZeroCount: 0 };
  }

  // Trim trailing zeros
  let endIdx = arr.length - 1;
  let trailingZeroCount = 0;
  while (endIdx >= 0 && (!Number.isFinite(arr[endIdx]) || arr[endIdx] === 0)) {
    trailingZeroCount++;
    endIdx--;
  }

  const trimmed = arr.slice(0, endIdx + 1);
  const positives = trimmed.filter((v) => typeof v === "number" && Number.isFinite(v) && v > 0);

  if (positives.length === 0) {
    return { gainMillions: null, gainExact: 0, positiveDaysCount: 0, trailingZeroCount };
  }

  const firstPositive = positives[0];
  let lastPositive = positives[positives.length - 1];
  if (typeof member.next_month_start === "number" && member.next_month_start > lastPositive) {
    lastPositive = member.next_month_start;
  }

  const gainExact = Math.max(0, lastPositive - firstPositive);
  const gainMillions = Math.round((gainExact / 1_000_000) * 10) / 10;

  return {
    gainMillions,
    gainExact,
    positiveDaysCount: positives.length,
    trailingZeroCount,
  };
}

function detectLeftOrInactive(
  member: RawExportMember,
  year: number,
  month: number,
  circleLastUpdated: string,
  positiveDaysCount: number,
  trailingZeroCount: number
): boolean {
  if (member.isActive === false) {
    return true;
  }

  const memberUpdatedMs = member.last_updated ? Date.parse(member.last_updated) : NaN;
  const circleUpdatedMs = circleLastUpdated ? Date.parse(circleLastUpdated) : NaN;

  if (!Number.isNaN(memberUpdatedMs) && !Number.isNaN(circleUpdatedMs)) {
    const daysInMonth = new Date(year, month, 0).getDate();
    const mDate = new Date(memberUpdatedMs);
    // Jika member berhenti update di bulan tsb jauh sebelum akhir bulan & sisa daily_fans 0
    if (
      mDate.getUTCFullYear() === year &&
      mDate.getUTCMonth() + 1 === month &&
      mDate.getUTCDate() < Math.min(daysInMonth - 3, 25) &&
      trailingZeroCount >= 5 &&
      positiveDaysCount <= 20
    ) {
      return true;
    }
  }

  return false;
}

export async function loadMonthlyJsonFiles(): Promise<ParsedMonthFile[]> {
  let entries: string[] = [];
  try {
    entries = await fs.readdir(DATA_DIR);
  } catch {
    return [];
  }

  const jsonFiles = entries.filter(
    (name) => name.toLowerCase().endsWith(".json") && name.toLowerCase() !== "club-cache.json"
  );

  const parsedMonths: ParsedMonthFile[] = [];

  for (const filename of jsonFiles) {
    try {
      const rawText = await fs.readFile(path.join(DATA_DIR, filename), "utf-8");
      const raw = JSON.parse(rawText) as RawExportFile;
      const parsed = parseSingleMonthObject(filename, raw);
      if (parsed) {
        parsedMonths.push(parsed);
      }
    } catch {
      // Skip malformed JSON file
    }
  }

  if (liveMonthOverlay) {
    const idx = parsedMonths.findIndex(
      (m) => m.year === liveMonthOverlay!.year && m.month === liveMonthOverlay!.month
    );
    if (idx >= 0) {
      parsedMonths[idx] = liveMonthOverlay;
    } else {
      parsedMonths.push(liveMonthOverlay);
    }
  }

  parsedMonths.sort((a, b) => (a.year !== b.year ? a.year - b.year : a.month - b.month));
  return parsedMonths;
}

let liveMonthOverlay: ParsedMonthFile | null = null;
let lastLiveFetchMs = 0;
let liveSyncPromise: Promise<boolean> | null = null;

function parseSingleMonthObject(filename: string, raw: RawExportFile): ParsedMonthFile | null {
  if (!raw || !Array.isArray(raw.members) || !raw.circle) return null;

  const ym = extractYearMonth(filename, raw);
  if (!ym) return null;

  const circleLastUpdated =
    raw.circle.last_live_update || raw.circle.last_updated || new Date().toISOString();
  const memberMap = new Map<string, ParsedMemberMonth>();

  for (const m of raw.members) {
    const viewerId = String(m.viewer_id ?? m.trainer_id ?? "").trim();
    const ign = String(m.trainer_name ?? m.name ?? "").trim();
    if (!viewerId && !ign) continue;
    const key = viewerId || normalizeSearchText(ign);

    const rawArr = toNumberArray(m.daily_fans_raw);
    const arr = rawArr.length > 0 ? rawArr : toNumberArray(m.daily_fans);
    const positives = arr.filter((v) => Number.isFinite(v) && v > 0);
    const derivedFanCount = positives.length > 0 ? positives[positives.length - 1] : 0;
    const derivedTodayGain =
      positives.length >= 2
        ? Math.max(0, positives[positives.length - 1] - positives[positives.length - 2])
        : 0;

    // Hitung gain harian per tanggal (selisih kumulatif antar hari yang sudah tercatat)
    let lastNonZeroIdx = arr.length - 1;
    while (lastNonZeroIdx >= 0 && (!Number.isFinite(arr[lastNonZeroIdx]) || arr[lastNonZeroIdx] === 0)) {
      lastNonZeroIdx--;
    }
    const dailyDeltas: number[] = [];
    for (let i = 1; i <= lastNonZeroIdx; i++) {
      const prev = arr[i - 1];
      const curr = arr[i];
      if (Number.isFinite(prev) && Number.isFinite(curr) && prev > 0 && curr > 0) {
        dailyDeltas.push(Math.max(0, curr - prev));
      } else {
        dailyDeltas.push(0);
      }
    }

    const { gainMillions, gainExact, positiveDaysCount, trailingZeroCount } =
      computeSafeMonthlyGain(m);
    const isLeft = detectLeftOrInactive(
      m,
      ym.year,
      ym.month,
      circleLastUpdated,
      positiveDaysCount,
      trailingZeroCount
    );

    memberMap.set(key, {
      viewerId: key,
      ign: ign || key,
      gainMillions: isLeft ? null : gainMillions,
      gainExact: isLeft ? 0 : gainExact,
      fanCount: typeof m.fan_count === "number" ? m.fan_count : derivedFanCount,
      todayGain: typeof m.today_gain === "number" ? m.today_gain : derivedTodayGain,
      dailyGain: typeof m.daily_gain === "number" ? m.daily_gain : derivedTodayGain,
      dailyDeltas,
      status: isLeft ? "left" : gainMillions !== null ? "active" : "missing",
      lastUpdated: m.last_updated || circleLastUpdated,
    });
  }

  return {
    filename,
    year: ym.year,
    month: ym.month,
    label: MONTH_NAMES_ID[ym.month - 1] || String(ym.month),
    circle: raw.circle,
    members: memberMap,
    lastUpdated: circleLastUpdated,
  };
}

export function getSyncIntervalMinutes(): number {
  const raw = Number(process.env.SYNC_INTERVAL_MINUTES || 10);
  return Number.isFinite(raw) && raw > 0 ? raw : 10;
}

export async function syncLiveMonthFromApi(
  circleIdOverride?: string,
  apiKeyOverride?: string
): Promise<{ ok: boolean; message: string; syncedAt?: string }> {
  const apiKey = apiKeyOverride?.trim() || process.env.UMA_API_KEY?.trim() || "";
  const circleId =
    circleIdOverride?.trim() ||
    process.env.CIRCLE_ID?.trim() ||
    process.env.UMA_CIRCLE_ID?.trim() ||
    "528158136";

  if (!apiKey) {
    return { ok: false, message: "UMA_API_KEY belum dikonfigurasi." };
  }

  // Hitung tahun & bulan saat ini dalam JST (UTC+9)
  const nowJst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const year = nowJst.getUTCFullYear();
  const month = nowJst.getUTCMonth() + 1;
  const monthPadded = String(month).padStart(2, "0");
  const filename = `circle_${circleId}_${year}_${monthPadded}_stats.json`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const url = `https://uma.moe/api/v4/circles?circle_id=${encodeURIComponent(
      circleId
    )}&year=${year}&month=${month}`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "UmaClubFanTracker/1.0",
        "X-API-Key": apiKey,
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return { ok: false, message: `uma.moe HTTP ${res.status}` };
    }

    const raw = (await res.json()) as RawExportFile;
    const parsed = parseSingleMonthObject(filename, { ...raw, year, month });
    if (!parsed) {
      return { ok: false, message: "Format respons API uma.moe tidak valid." };
    }

    liveMonthOverlay = parsed;
    lastLiveFetchMs = Date.now();

    // Simpan ke folder data/ jika filesystem writable (lokal)
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(
        path.join(DATA_DIR, filename),
        JSON.stringify({ ...raw, year, month }, null, 2),
        "utf-8"
      );
    } catch {
      // Abaikan di environment read-only seperti Vercel serverless; liveMonthOverlay tetap aktif
    }

    return {
      ok: true,
      message: `Data bulan ${parsed.label} ${year} berhasil disinkronkan dari uma.moe.`,
      syncedAt: parsed.lastUpdated,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Gagal menghubungi API uma.moe.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function getFreshClubData(
  periodMode: PeriodMode = "current",
  targetFansOverride?: number,
  forceSync = false
): Promise<ClubData | null> {
  const apiKey = process.env.UMA_API_KEY?.trim();
  const maxAgeMs = getSyncIntervalMinutes() * 60 * 1000;
  const isStale = forceSync || !lastLiveFetchMs || Date.now() - lastLiveFetchMs >= maxAgeMs;

  if (apiKey && isStale) {
    if (!liveSyncPromise) {
      liveSyncPromise = syncLiveMonthFromApi()
        .then((r) => r.ok)
        .catch(() => false)
        .finally(() => {
          liveSyncPromise = null;
        });
    }
    await liveSyncPromise;
  }

  return parseClubDataFromFolder(periodMode, targetFansOverride);
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function generateDailyFansCsv(
  periodMode: PeriodMode = "current"
): Promise<{ filename: string; csv: string } | null> {
  await getFreshClubData(periodMode);
  const months = await loadMonthlyJsonFiles();
  if (months.length === 0) return null;

  const targetMonth =
    periodMode === "completed" && months.length >= 2
      ? months[months.length - 2]
      : months[months.length - 1];

  const rows = Array.from(targetMonth.members.values()).sort((a, b) => {
    const activeDiff = Number(b.status === "active") - Number(a.status === "active");
    if (activeDiff !== 0) return activeDiff;
    return b.gainExact - a.gainExact;
  });

  const maxDays = rows.reduce((max, r) => Math.max(max, r.dailyDeltas.length), 0);
  const dayHeaders: string[] = [];
  for (let d = 1; d <= maxDays; d++) {
    const dd = String(d).padStart(2, "0");
    dayHeaders.push(`${dd} ${targetMonth.label} (Gain)`);
  }

  const header = [
    "Rank",
    "Trainer ID",
    "IGN",
    "Status",
    "Total Fans",
    "Monthly Gain",
    "Today Gain",
    "Daily Gain",
    ...dayHeaders,
  ]
    .map(escapeCsvCell)
    .join(",");

  const lines = [header];
  rows.forEach((r, idx) => {
    const dayCells: Array<number | string> = [];
    for (let d = 0; d < maxDays; d++) {
      dayCells.push(d < r.dailyDeltas.length ? r.dailyDeltas[d] : "");
    }

    const line = [
      idx + 1,
      r.viewerId,
      r.ign,
      r.status === "active" ? "Active" : r.status === "left" ? "Left" : "Inactive",
      r.fanCount,
      r.gainExact,
      r.todayGain,
      r.dailyGain,
      ...dayCells,
    ]
      .map(escapeCsvCell)
      .join(",");
    lines.push(line);
  });

  const monthPadded = String(targetMonth.month).padStart(2, "0");
  const filename = `uma-taida-daily-fans-${targetMonth.year}-${monthPadded}.csv`;
  const csv = "\uFEFF" + lines.join("\r\n");

  return { filename, csv };
}

export async function parseClubDataFromFolder(
  periodMode: PeriodMode = "current",
  targetFansOverride?: number
): Promise<ClubData | null> {
  const months = await loadMonthlyJsonFiles();
  if (months.length === 0) return null;

  const latestMonth = months[months.length - 1];
  let windowMonths: ParsedMonthFile[];

  if (periodMode === "completed" && months.length >= 4) {
    // 3 bulan selesai terakhir (tidak termasuk bulan berjalan terbaru)
    windowMonths = months.slice(-4, -1);
  } else {
    // Termasuk bulan berjalan (3 bulan terakhir)
    windowMonths = months.slice(-3);
  }

  const m3File = windowMonths.length === 3 ? windowMonths[0] : windowMonths.length === 2 ? null : null;
  const m2File = windowMonths.length === 3 ? windowMonths[1] : windowMonths.length === 2 ? windowMonths[0] : null;
  const m1File = windowMonths[windowMonths.length - 1];

  const monthLabels: MonthLabels = {
    month3: m3File?.label || "-",
    month2: m2File?.label || "-",
    month1: m1File?.label || "-",
  };

  // Gabungkan semua viewer_id yang muncul di window 3 bulan (atau latest)
  const viewerIds = new Set<string>();
  for (const mf of windowMonths) {
    for (const key of mf.members.keys()) {
      viewerIds.add(key);
    }
  }

  const members: ClubMember[] = [];
  for (const viewerId of viewerIds) {
    const rec3 = m3File?.members.get(viewerId);
    const rec2 = m2File?.members.get(viewerId);
    const rec1 = m1File?.members.get(viewerId);
    const recLatest = latestMonth.members.get(viewerId) || rec1 || rec2 || rec3;
    if (!recLatest) continue;

    const monthlyGains: MonthlyGains = {
      month3: rec3 ? rec3.gainMillions : null,
      month2: rec2 ? rec2.gainMillions : null,
      month1: rec1 ? rec1.gainMillions : null,
    };

    const monthlyStatuses: MonthlyStatuses = {
      month3: rec3 ? rec3.status : "missing",
      month2: rec2 ? rec2.status : "missing",
      month1: rec1 ? rec1.status : "missing",
    };

    const isCurrentlyActive =
      (latestMonth.members.get(viewerId)?.status ?? "missing") === "active";

    members.push({
      id: `uma-${viewerId}`,
      ign: recLatest.ign,
      normalizedIgn: normalizeSearchText(recLatest.ign),
      trainerId: viewerId,
      totalFans: recLatest.fanCount,
      todayGain: recLatest.todayGain,
      dailyGain: recLatest.dailyGain,
      monthlyGainExact: rec1?.gainExact ?? recLatest.gainExact,
      isActive: isCurrentlyActive,
      monthlyGains,
      monthlyStatuses,
      updatedAt: recLatest.lastUpdated,
    });
  }

  members.sort((a, b) => {
    const activeDiff = Number(Boolean(b.isActive)) - Number(Boolean(a.isActive));
    if (activeDiff !== 0) return activeDiff;
    return (b.monthlyGains.month1 ?? 0) - (a.monthlyGains.month1 ?? 0);
  });

  const c = latestMonth.circle;
  const defaultTarget = Number(
    process.env.TARGET_FANS_MILLION || process.env.NEXT_PUBLIC_DEFAULT_TARGET_FANS || 90
  );
  return {
    circleId: String(
      c.circle_id ?? process.env.CIRCLE_ID ?? process.env.UMA_CIRCLE_ID ?? "528158136"
    ),
    circleName: c.name || "Uma Taida",
    comment: c.comment,
    leaderName: c.leader_name,
    monthlyRank: c.live_rank ?? c.monthly_rank,
    monthlyPoint: c.monthly_point,
    livePoints: c.live_points ?? undefined,
    targetFans:
      targetFansOverride && targetFansOverride > 0 ? targetFansOverride : defaultTarget,
    source: liveMonthOverlay ? "uma.moe" : "data-json",
    lastSyncedAt: latestMonth.lastUpdated,
    monthLabels,
    periodMode,
    availableMonths: months.map((m) => `${m.label} ${m.year}`),
    members,
  };
}
