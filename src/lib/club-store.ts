import fs from "fs/promises";
import path from "path";
import { ClubData, ClubMember, MonthLabels } from "@/types/club";
import { normalizeFansToMillions } from "@/lib/calculations";

const CACHE_DIR = path.join(process.cwd(), "data");
const CACHE_FILE = path.join(CACHE_DIR, "club-cache.json");

let memoryCache: ClubData | null = null;
let syncInFlight: Promise<ClubData> | null = null;

const DEFAULT_SYNC_INTERVAL_HOURS = 12;

export async function ensureFreshClubCache(): Promise<ClubData> {
  const current = await readClubCache();
  const apiKey = process.env.UMA_API_KEY?.trim();

  if (!apiKey || !current.circleId || current.circleId === "demo-club") {
    return current;
  }

  const intervalHours = Number(process.env.AUTO_SYNC_INTERVAL_HOURS || DEFAULT_SYNC_INTERVAL_HOURS);
  const maxAgeMs = (Number.isFinite(intervalHours) && intervalHours > 0 ? intervalHours : DEFAULT_SYNC_INTERVAL_HOURS) * 60 * 60 * 1000;
  const lastSyncMs = current.lastSyncedAt ? Date.parse(current.lastSyncedAt) : 0;
  const isStale = !lastSyncMs || Date.now() - lastSyncMs >= maxAgeMs;

  if (!isStale) {
    return current;
  }

  if (!syncInFlight) {
    syncInFlight = syncFromUmaMoe(current.circleId, apiKey)
      .then((res) => res.data)
      .catch(() => current)
      .finally(() => {
        syncInFlight = null;
      });
  }

  return syncInFlight;
}

export function getDefaultMonthLabels(): MonthLabels {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("id-ID", { month: "short" });
  const m1Date = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const m2Date = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const m3Date = new Date(now.getFullYear(), now.getMonth() - 3, 1);
  return {
    month3: fmt.format(m3Date),
    month2: fmt.format(m2Date),
    month1: fmt.format(m1Date),
  };
}

export function createDemoClubData(circleId = "demo-club"): ClubData {
  const now = new Date().toISOString();
  const labels = getDefaultMonthLabels();

  const members: ClubMember[] = [
    {
      id: "m-1",
      ign: "KitasanBlack99",
      trainerId: "884120319",
      monthlyGains: { month3: 118.4, month2: 124.2, month1: 131.0 },
      updatedAt: now,
    },
    {
      id: "m-2",
      ign: "OguriCap_ID",
      trainerId: "741902331",
      monthlyGains: { month3: 102.5, month2: 96.8, month1: 105.1 },
      updatedAt: now,
    },
    {
      id: "m-3",
      ign: "SpecialWeek_77",
      trainerId: "551920114",
      monthlyGains: { month3: 94.0, month2: 91.5, month1: 98.2 },
      updatedAt: now,
    },
    {
      id: "m-4",
      ign: "TokaiTeio_Run",
      trainerId: "662019332",
      monthlyGains: { month3: 89.2, month2: 93.4, month1: 90.8 },
      updatedAt: now,
    },
    {
      id: "m-5",
      ign: "SilenceSuzuka",
      trainerId: "331094812",
      monthlyGains: { month3: 110.0, month2: 88.5, month1: 95.3 },
      updatedAt: now,
    },
    {
      id: "m-6",
      ign: "MejiroMcQueen",
      trainerId: "991028371",
      monthlyGains: { month3: 84.5, month2: 86.0, month1: 88.2 },
      updatedAt: now,
    },
    {
      id: "m-7",
      ign: "SymboliRudolf",
      trainerId: "441209381",
      monthlyGains: { month3: 92.1, month2: 79.4, month1: 83.0 },
      updatedAt: now,
    },
    {
      id: "m-8",
      ign: "DaiwaScarlet",
      trainerId: "120938471",
      monthlyGains: { month3: 78.0, month2: 81.2, month1: 76.5 },
      updatedAt: now,
    },
    {
      id: "m-9",
      ign: "Vodka_Turbo",
      trainerId: "209381746",
      monthlyGains: { month3: 74.2, month2: 70.8, month1: 79.1 },
      updatedAt: now,
    },
    {
      id: "m-10",
      ign: "GoldShipEnjoyer",
      trainerId: "509182734",
      monthlyGains: { month3: 68.4, month2: 61.0, month1: 58.2 },
      updatedAt: now,
    },
    {
      id: "m-11",
      ign: "HaruUraraRun",
      trainerId: "619283745",
      monthlyGains: { month3: 54.0, month2: 49.5, month1: 52.1 },
      updatedAt: now,
    },
    {
      id: "m-12",
      ign: "RiceShowerCry",
      trainerId: "729384756",
      monthlyGains: { month3: 42.3, month2: 38.0, month1: 45.6 },
      updatedAt: now,
    },
  ];

  return {
    circleId,
    circleName: circleId === "demo-club" ? "Bottom 3 Accounts (Demo)" : `Circle ${circleId}`,
    targetFans: Number(process.env.NEXT_PUBLIC_DEFAULT_TARGET_FANS || 90),
    source: "demo",
    lastSyncedAt: now,
    monthLabels: labels,
    members,
  };
}

export async function readClubCache(): Promise<ClubData> {
  if (memoryCache) {
    return memoryCache;
  }

  try {
    const raw = await fs.readFile(CACHE_FILE, "utf-8");
    const parsed = JSON.parse(raw) as ClubData;
    if (parsed && Array.isArray(parsed.members)) {
      memoryCache = parsed;
      return parsed;
    }
  } catch {
    // Cache file does not exist yet or cannot be read
  }

  const initial = createDemoClubData(process.env.UMA_CIRCLE_ID || "528158136");
  await writeClubCache(initial);
  return initial;
}

export async function writeClubCache(data: ClubData): Promise<void> {
  memoryCache = data;
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(CACHE_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch {
    // Ignore disk write errors on read-only environments; memoryCache remains valid
  }
}

interface RawUmaMember {
  id?: string | number;
  trainer_id?: string | number;
  trainerId?: string | number;
  name?: string;
  ign?: string;
  username?: string;
  fans?: number;
  fan_count?: number;
  total_fans?: number;
  today_gain?: number;
  daily_gain?: number;
  monthly_gain?: number;
  isActive?: boolean;
  monthly_gains?: number[];
  monthlyGains?: number[] | { month3?: number; month2?: number; month1?: number };
  history?: Array<{ gain?: number; fans?: number; month?: string }>;
  month3?: number;
  month2?: number;
  month1?: number;
}

function mapRawMembers(rawMembers: RawUmaMember[], now: string): ClubMember[] {
  return rawMembers
    .map((m, idx) => {
      const ign = String(m.ign || m.name || m.username || `Trainer_${idx + 1}`).trim();
      let month3: number | null = null;
      let month2: number | null = null;
      let month1: number | null = null;

      if (Array.isArray(m.monthlyGains)) {
        month3 = normalizeFansToMillions(m.monthlyGains[0]);
        month2 = normalizeFansToMillions(m.monthlyGains[1]);
        month1 = normalizeFansToMillions(m.monthlyGains[2]);
      } else if (m.monthlyGains && typeof m.monthlyGains === "object") {
        month3 = normalizeFansToMillions(m.monthlyGains.month3);
        month2 = normalizeFansToMillions(m.monthlyGains.month2);
        month1 = normalizeFansToMillions(m.monthlyGains.month1);
      } else if (Array.isArray(m.monthly_gains)) {
        month3 = normalizeFansToMillions(m.monthly_gains[0]);
        month2 = normalizeFansToMillions(m.monthly_gains[1]);
        month1 = normalizeFansToMillions(m.monthly_gains[2]);
      } else if (typeof m.monthly_gain === "number") {
        month1 = normalizeFansToMillions(m.monthly_gain);
      } else if (Array.isArray(m.history) && m.history.length > 0) {
        const last3 = m.history.slice(-3);
        month3 = normalizeFansToMillions(last3[0]?.gain ?? last3[0]?.fans);
        month2 = normalizeFansToMillions(last3[1]?.gain ?? last3[1]?.fans);
        month1 = normalizeFansToMillions(last3[2]?.gain ?? last3[2]?.fans);
      } else {
        month3 = normalizeFansToMillions(m.month3);
        month2 = normalizeFansToMillions(m.month2);
        month1 = normalizeFansToMillions(m.month1);
      }

      return {
        id: String(m.id ?? m.trainer_id ?? m.trainerId ?? `member-${idx + 1}`),
        ign,
        trainerId: m.trainer_id || m.trainerId ? String(m.trainer_id ?? m.trainerId) : undefined,
        totalFans:
          typeof m.total_fans === "number"
            ? m.total_fans
            : typeof m.fan_count === "number"
            ? m.fan_count
            : m.fans,
        todayGain: typeof m.today_gain === "number" ? m.today_gain : undefined,
        dailyGain: typeof m.daily_gain === "number" ? m.daily_gain : undefined,
        monthlyGainExact: typeof m.monthly_gain === "number" ? m.monthly_gain : undefined,
        isActive: typeof m.isActive === "boolean" ? m.isActive : undefined,
        monthlyGains: { month3, month2, month1 },
        updatedAt: now,
      };
    })
    .filter((m) => m.ign.length > 0);
}

interface UmaV4Member {
  id?: number;
  circle_id?: number;
  viewer_id?: number;
  trainer_name?: string | null;
  year?: number;
  month?: number;
  daily_fans?: number[] | string;
  next_month_start?: number | null;
}

interface UmaV4CircleResponse {
  circle?: {
    circle_id?: number;
    name?: string;
  };
  members?: UmaV4Member[];
}

function computeMonthlyGainFromDaily(member: UmaV4Member): number | null {
  const raw = member.daily_fans;
  const daily = Array.isArray(raw)
    ? raw
    : typeof raw === "string"
    ? raw
        .trim()
        .split(/\s+/)
        .map((s) => Number(s))
        .filter((n) => Number.isFinite(n))
    : [];
  if (daily.length === 0) return null;
  const nonZero = daily.filter((v) => typeof v === "number" && v > 0);
  if (nonZero.length === 0) return null;
  const start = nonZero[0];
  const end =
    typeof member.next_month_start === "number" && member.next_month_start > nonZero[nonZero.length - 1]
      ? member.next_month_start
      : nonZero[nonZero.length - 1];
  const gain = Math.max(0, end - start);
  return normalizeFansToMillions(gain);
}

function getLastThreeMonths(): Array<{ year: number; month: number; label: string }> {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("id-ID", { month: "short" });
  const result: Array<{ year: number; month: number; label: string }> = [];
  for (const offset of [3, 2, 1]) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    result.push({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      label: fmt.format(d),
    });
  }
  return result;
}

export async function syncFromUmaMoe(
  circleId: string,
  apiKey?: string,
  targetFans?: number
): Promise<{ ok: boolean; data: ClubData; message: string }> {
  const current = await readClubCache();
  const cleanId = circleId.trim();

  if (!cleanId || cleanId === "demo-club") {
    const demo = createDemoClubData("demo-club");
    if (targetFans && targetFans > 0) demo.targetFans = targetFans;
    await writeClubCache(demo);
    return {
      ok: true,
      data: demo,
      message: "Menggunakan data demo lokal (isi Circle ID asli untuk sinkronisasi uma.moe).",
    };
  }

  const key = apiKey?.trim() || process.env.UMA_API_KEY?.trim() || "";
  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "UmaClubFanTracker/1.0",
  };
  if (key) {
    headers["X-API-Key"] = key;
  }

  const months = getLastThreeMonths();
  let lastError = "Tidak dapat terhubung ke uma.moe.";

  try {
    const responses = await Promise.all(
      months.map(async ({ year, month }) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
          const url = `https://uma.moe/api/v4/circles?circle_id=${encodeURIComponent(
            cleanId
          )}&month=${month}&year=${year}`;
          const res = await fetch(url, {
            method: "GET",
            headers,
            signal: controller.signal,
            cache: "no-store",
          });
          if (!res.ok) {
            return { ok: false as const, status: res.status };
          }
          const json = (await res.json()) as UmaV4CircleResponse;
          return { ok: true as const, json };
        } finally {
          clearTimeout(timer);
        }
      })
    );

    const firstFailed = responses.find((r) => !r.ok);
    if (firstFailed && !firstFailed.ok) {
      lastError =
        firstFailed.status === 403 || firstFailed.status === 401
          ? `uma.moe membutuhkan UMA_API_KEY (HTTP ${firstFailed.status}: proteksi browser_proof/API key). Buat API key di Account Settings uma.moe atau gunakan Import CSV/JSON.`
          : `uma.moe merespons HTTP ${firstFailed.status}.`;
    } else {
      const okPayloads = responses.map((r) => (r.ok ? r.json : {}));
      const memberMap = new Map<string, ClubMember>();
      const now = new Date().toISOString();
      let resolvedName = `Circle ${cleanId}`;

      okPayloads.forEach((payload, idx) => {
        if (payload.circle?.name) {
          resolvedName = payload.circle.name;
        }
        const list = payload.members || [];
        list.forEach((m) => {
          const keyId = String(m.viewer_id || m.id || m.trainer_name || "");
          if (!keyId) return;
          const existing = memberMap.get(keyId) || {
            id: keyId,
            ign: m.trainer_name?.trim() || `Trainer_${keyId}`,
            trainerId: m.viewer_id ? String(m.viewer_id) : undefined,
            monthlyGains: { month3: null, month2: null, month1: null },
            updatedAt: now,
          };
          const gain = computeMonthlyGainFromDaily(m);
          if (idx === 0) existing.monthlyGains.month3 = gain;
          if (idx === 1) existing.monthlyGains.month2 = gain;
          if (idx === 2) existing.monthlyGains.month1 = gain;
          memberMap.set(keyId, existing);
        });
      });

      const mapped = Array.from(memberMap.values());
      if (mapped.length > 0) {
        const updated: ClubData = {
          circleId: cleanId,
          circleName: resolvedName,
          targetFans: targetFans && targetFans > 0 ? targetFans : current.targetFans,
          source: "uma.moe",
          lastSyncedAt: now,
          monthLabels: {
            month3: months[0].label,
            month2: months[1].label,
            month1: months[2].label,
          },
          members: mapped,
        };
        await writeClubCache(updated);
        return {
          ok: true,
          data: updated,
          message: `Berhasil sinkronisasi ${mapped.length} anggota dari uma.moe (${resolvedName}).`,
        };
      }
      lastError = "Data anggota dari uma.moe kosong untuk Circle ID tersebut.";
    }
  } catch (err) {
    lastError =
      err instanceof Error ? `Gagal menghubungi uma.moe: ${err.message}` : lastError;
  }

  return {
    ok: false,
    data: current,
    message: `${lastError} Menggunakan data cache lokal.`,
  };
}

export async function importClubData(
  rawText: string,
  format: "json" | "csv",
  circleName?: string,
  circleId?: string
): Promise<{ ok: boolean; data?: ClubData; message: string }> {
  const current = await readClubCache();
  const now = new Date().toISOString();

  try {
    let members: ClubMember[] = [];
    let resolvedName = circleName?.trim() || current.circleName;
    let resolvedCircleId = circleId?.trim() || current.circleId;
    let resolvedComment = current.comment;
    let resolvedLeader = current.leaderName;
    let resolvedRank = current.monthlyRank;
    let resolvedMonthlyPoint = current.monthlyPoint;
    let resolvedLivePoints = current.livePoints;

    if (format === "json") {
      const parsed = JSON.parse(rawText);
      if (Array.isArray(parsed)) {
        members = mapRawMembers(parsed, now);
      } else if (parsed && Array.isArray(parsed.members)) {
        if (parsed.circle?.name || parsed.circleName || parsed.name) {
          resolvedName = String(parsed.circle?.name || parsed.circleName || parsed.name);
        }
        if (parsed.circle?.circle_id) {
          resolvedCircleId = String(parsed.circle.circle_id);
        }
        if (parsed.circle?.comment) resolvedComment = String(parsed.circle.comment);
        if (parsed.circle?.leader_name) resolvedLeader = String(parsed.circle.leader_name);
        if (typeof parsed.circle?.monthly_rank === "number") resolvedRank = parsed.circle.monthly_rank;
        if (typeof parsed.circle?.monthly_point === "number") resolvedMonthlyPoint = parsed.circle.monthly_point;
        if (typeof parsed.circle?.live_points === "number") resolvedLivePoints = parsed.circle.live_points;
        members = mapRawMembers(parsed.members, now);
      }
    } else {
      const lines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (lines.length === 0) {
        return { ok: false, message: "File CSV kosong." };
      }

      const startIdx = lines[0].toLowerCase().includes("ign") || lines[0].toLowerCase().includes("name") ? 1 : 0;

      members = lines.slice(startIdx).map((line, idx) => {
        const cols = line.split(/[,\t;]/).map((c) => c.trim().replace(/^"|"$/g, ""));
        const ign = cols[0] || `Member_${idx + 1}`;
        return {
          id: `csv-${idx + 1}`,
          ign,
          monthlyGains: {
            month3: normalizeFansToMillions(cols[1]),
            month2: normalizeFansToMillions(cols[2]),
            month1: normalizeFansToMillions(cols[3]),
          },
          updatedAt: now,
        };
      });
    }

    if (members.length === 0) {
      return { ok: false, message: "Tidak ada data anggota yang valid ditemukan." };
    }

    const updated: ClubData = {
      ...current,
      circleId: resolvedCircleId,
      circleName: resolvedName,
      comment: resolvedComment,
      leaderName: resolvedLeader,
      monthlyRank: resolvedRank,
      monthlyPoint: resolvedMonthlyPoint,
      livePoints: resolvedLivePoints,
      source: "imported",
      lastSyncedAt: now,
      members,
    };

    await writeClubCache(updated);
    return {
      ok: true,
      data: updated,
      message: `Berhasil mengimpor ${members.length} anggota (${format.toUpperCase()}).`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Gagal memproses ${format.toUpperCase()}: ${
        err instanceof Error ? err.message : "Format tidak valid"
      }`,
    };
  }
}
