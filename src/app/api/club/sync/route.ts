import { NextRequest, NextResponse } from "next/server";
import { readClubCache, syncFromUmaMoe, writeClubCache } from "@/lib/club-store";
import { getFreshClubData, syncLiveMonthFromApi } from "@/lib/parseClubData";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const liveResult = await syncLiveMonthFromApi();
    if (liveResult.ok) {
      const data = await getFreshClubData("current");
      return NextResponse.json({ ok: true, message: liveResult.message, data }, { status: 200 });
    }
    const current = await readClubCache();
    const result = await syncFromUmaMoe(current.circleId);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: "Gagal menjalankan cron sinkronisasi.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      circleId?: string;
      apiKey?: string;
      targetFans?: number;
      updateSettingsOnly?: boolean;
    };

    if (body.updateSettingsOnly) {
      const current = await readClubCache();
      const updated = {
        ...current,
        circleId: body.circleId?.trim() || current.circleId,
        targetFans:
          typeof body.targetFans === "number" && body.targetFans > 0
            ? body.targetFans
            : current.targetFans,
      };
      await writeClubCache(updated);
      return NextResponse.json({
        ok: true,
        message: "Pengaturan club diperbarui.",
        data: updated,
      });
    }

    const current = await readClubCache();
    const circleId = body.circleId?.trim() || current.circleId;
    const liveResult = await syncLiveMonthFromApi(circleId, body.apiKey);
    if (liveResult.ok) {
      const data = await getFreshClubData("current", body.targetFans);
      return NextResponse.json({
        ok: true,
        message: liveResult.message,
        data,
      });
    }
    const result = await syncFromUmaMoe(circleId, body.apiKey, body.targetFans);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: "Terjadi kesalahan saat sinkronisasi.",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
