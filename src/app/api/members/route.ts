import { NextRequest, NextResponse } from "next/server";
import { ensureFreshClubCache } from "@/lib/club-store";
import { getBottomAccounts } from "@/lib/calculations";

export async function GET(request: NextRequest) {
  try {
    const query = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
    const club = await ensureFreshClubCache();

    const matchedMembers = query
      ? club.members.filter((m) => m.ign.toLowerCase().includes(query))
      : club.members;

    const bottom3 = getBottomAccounts(club.members, club.targetFans, 3);
    const bottom10 = getBottomAccounts(club.members, club.targetFans, 10);

    return NextResponse.json({
      circleId: club.circleId,
      circleName: club.circleName,
      targetFans: club.targetFans,
      source: club.source,
      lastSyncedAt: club.lastSyncedAt,
      monthLabels: club.monthLabels,
      totalMembers: club.members.length,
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
