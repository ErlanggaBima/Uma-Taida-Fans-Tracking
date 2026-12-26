import { NextRequest, NextResponse } from "next/server";
import { readClubCache } from "@/lib/club-store";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const decoded = decodeURIComponent(id).trim().toLowerCase();
    const club = await readClubCache();

    const member = club.members.find(
      (m) => m.id.toLowerCase() === decoded || m.ign.toLowerCase() === decoded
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
