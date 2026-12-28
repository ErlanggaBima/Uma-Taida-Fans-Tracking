import { NextRequest, NextResponse } from "next/server";
import { readClubCache } from "@/lib/club-store";
import { normalizeSearchText, parseClubDataFromFolder } from "@/lib/parseClubData";
import { PeriodMode } from "@/types/club";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const decoded = normalizeSearchText(decodeURIComponent(id));
    const periodParam = request.nextUrl.searchParams.get("period");
    const periodMode: PeriodMode = periodParam === "completed" ? "completed" : "current";

    let club = await parseClubDataFromFolder(periodMode);
    if (!club) {
      club = await readClubCache();
    }

    const member = club.members.find(
      (m) =>
        m.id.toLowerCase() === decoded ||
        (m.normalizedIgn ?? normalizeSearchText(m.ign)) === decoded ||
        (m.trainerId ?? "").toLowerCase() === decoded
    );

    if (!member) {
      return NextResponse.json(
        { error: `Anggota dengan ID/IGN "${id}" tidak ditemukan.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      member,
      monthLabels: club.monthLabels,
      targetFans: club.targetFans,
      circleId: club.circleId,
      circleName: club.circleName,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Gagal mengambil detail anggota.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
