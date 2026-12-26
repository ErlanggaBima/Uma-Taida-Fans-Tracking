import { NextRequest, NextResponse } from "next/server";
import { importClubData } from "@/lib/club-store";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      rawText?: string;
      format?: "json" | "csv";
      circleName?: string;
      circleId?: string;
    };

    if (!body.rawText || !body.format) {
      return NextResponse.json(
        { ok: false, message: "Harap sertakan rawText dan format (json/csv)." },
        { status: 400 }
      );
    }

    const result = await importClubData(
      body.rawText,
      body.format,
      body.circleName,
      body.circleId
    );

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: "Gagal memproses import data.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
