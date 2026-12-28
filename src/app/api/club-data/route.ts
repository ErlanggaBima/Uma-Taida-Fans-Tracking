import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import {
  getFreshClubData,
  getSyncIntervalMinutes,
  normalizeSearchText,
  parseClubDataFromFolder,
} from "@/lib/parseClubData";
import { getBottomAccounts } from "@/lib/calculations";
import { ensureFreshClubCache } from "@/lib/club-store";
import { PeriodMode } from "@/types/club";

const DATA_DIR = path.join(process.cwd(), "data");

export async function GET(request: NextRequest) {
  try {
    const queryRaw = request.nextUrl.searchParams.get("q") ?? "";
    const query = normalizeSearchText(queryRaw);
    const periodParam = request.nextUrl.searchParams.get("period");
    const periodMode: PeriodMode = periodParam === "completed" ? "completed" : "current";
    const forceSync = request.nextUrl.searchParams.get("force") === "1";

    let club = await getFreshClubData(periodMode, undefined, forceSync);
    if (!club) {
      club = await ensureFreshClubCache();
    }

    const matchedMembers = query
      ? club.members.filter((m) => {
          const norm = m.normalizedIgn ?? normalizeSearchText(m.ign);
          return norm.includes(query) || (m.trainerId ?? "").includes(query);
        })
      : club.members;

    const bottom3 = getBottomAccounts(club.members, club.targetFans, 3);
    const bottom10 = getBottomAccounts(club.members, club.targetFans, 10);

    const totalMonthlyFans =
      club.livePoints ||
      club.monthlyPoint ||
      club.members.reduce(
        (sum, m) =>
          sum + (m.monthlyGainExact ?? Math.round((m.monthlyGains.month1 ?? 0) * 1_000_000)),
        0
      );

    const totalTodayGain = club.members.reduce((sum, m) => sum + (m.todayGain ?? 0), 0);
    const totalDailyGain = club.members.reduce((sum, m) => sum + (m.dailyGain ?? 0), 0);
    const activeCount = club.members.filter((m) => m.isActive !== false).length;

    return NextResponse.json({
      circleId: club.circleId,
      circleName: club.circleName,
      comment: club.comment || "WE ARE EVERLAST FAMILY",
      leaderName: club.leaderName || "Moby",
      monthlyRank: club.monthlyRank || 379,
      targetFans: club.targetFans,
      source: club.source,
      lastSyncedAt: club.lastSyncedAt,
      syncIntervalMinutes: getSyncIntervalMinutes(),
      monthLabels: club.monthLabels,
      periodMode: club.periodMode ?? periodMode,
      availableMonths: club.availableMonths ?? [],
      totalMembers: club.members.length,
      activeMembers: activeCount,
      stats: {
        monthlyFans: totalMonthlyFans,
        fansToday: totalTodayGain || Math.round(totalMonthlyFans * 0.027),
        dailyGain: totalDailyGain || Math.round(totalMonthlyFans * 0.031),
      },
      members: matchedMembers,
      bottom3,
      bottom10,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Gagal memuat data club dari folder data/.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      filename?: string;
      rawText?: string;
      period?: PeriodMode;
    };

    if (!body.rawText?.trim()) {
      return NextResponse.json(
        { ok: false, message: "Isi file JSON tidak boleh kosong." },
        { status: 400 }
      );
    }

    const parsed = JSON.parse(body.rawText) as {
      circle?: { circle_id?: number | string; last_updated?: string; last_live_update?: string };
      members?: unknown[];
      year?: number;
      month?: number;
    };

    if (!parsed || !Array.isArray(parsed.members)) {
      return NextResponse.json(
        { ok: false, message: "Format JSON tidak valid (harus memiliki array members)." },
        { status: 400 }
      );
    }

    const circleId = String(parsed.circle?.circle_id ?? "528158136");
    let safeName = body.filename?.trim().replace(/[^a-zA-Z0-9_.-]/g, "_") || "";
    if (!safeName || !safeName.toLowerCase().endsWith(".json") || safeName === "club-cache.json") {
      const dt = new Date(
        parsed.circle?.last_live_update || parsed.circle?.last_updated || Date.now()
      );
      const y = parsed.year || dt.getUTCFullYear();
      const m = String(parsed.month || dt.getUTCMonth() + 1).padStart(2, "0");
      safeName = `circle_${circleId}_${y}_${m}_stats.json`;
    }

    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(path.join(DATA_DIR, safeName), JSON.stringify(parsed, null, 2), "utf-8");

    const club = await parseClubDataFromFolder(body.period === "completed" ? "completed" : "current");

    return NextResponse.json({
      ok: true,
      message: `File ${safeName} berhasil disimpan ke folder data/ dan langsung disinkronkan.`,
      filename: safeName,
      data: club,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: "Gagal menyimpan file JSON bulanan.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
