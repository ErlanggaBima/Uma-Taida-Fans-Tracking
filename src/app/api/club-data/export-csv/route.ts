import { NextRequest, NextResponse } from "next/server";
import { generateDailyFansCsv } from "@/lib/parseClubData";
import { PeriodMode } from "@/types/club";

export async function GET(request: NextRequest) {
  try {
    const periodParam = request.nextUrl.searchParams.get("period");
    const periodMode: PeriodMode = periodParam === "completed" ? "completed" : "current";

    const result = await generateDailyFansCsv(periodMode);
    if (!result) {
      return NextResponse.json(
        { error: "Data harian belum tersedia untuk diekspor." },
        { status: 404 }
      );
    }

    return new NextResponse(result.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "Gagal membuat file CSV laporan harian.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
