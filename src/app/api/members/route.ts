import { NextRequest, NextResponse } from "next/server";
import { ensureFreshClubCache } from "@/lib/club-store";
import { getBottomAccounts } from "@/lib/calculations";
import { getFreshClubData, normalizeSearchText } from "@/lib/parseClubData";
import { PeriodMode } from "@/types/club";

export async function GET(request: NextRequest) {
  try {
    const query = normalizeSearchText(request.nextUrl.searchParams.get("q") ?? "");
    const periodParam = request.nextUrl.searchParams.get("period");
    const periodMode: PeriodMode = periodParam === "completed" ? "completed" : "current";

    let club = await getFreshClubData(periodMode);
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
    const activeCount = club.members.filter(
      (m) => m.isActive ?? ((m.monthlyGains.month1 ?? 0) > 0)
    ).length;

    return NextResponse.json({
      circleId: club.circleId,
      circleName: club.circleName,
      comment: club.comment || "WE ARE EVERLAST FAMILY",
      leaderName: club.leaderName || "Moby",
      monthlyRank: club.monthlyRank || 379,
      targetFans: club.targetFans,
      source: club.source,
      lastSyncedAt: club.lastSyncedAt,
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
        error: "Gagal memuat data anggota club.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
