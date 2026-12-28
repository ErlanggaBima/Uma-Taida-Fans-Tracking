import {
  ClubMember,
  MemberSummary,
  MonthlyGains,
  MonthlyStatuses,
  MonthStatusFlag,
  StatusResult,
} from "@/types/club";

export function normalizeSearchText(text: string): string {
  return text.normalize("NFKC").trim().toLowerCase();
}

export function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  if (Number.isNaN(num) || !Number.isFinite(num)) return null;
  return Math.max(0, num);
}

/**
 * Normalizes fan gain values to millions (e.g. 92500000 -> 92.5).
 * Values <= 10000 are assumed to already be in millions.
 */
export function normalizeFansToMillions(value: unknown): number | null {
  const num = toNumberOrNull(value);
  if (num === null) return null;
  if (num > 10000) {
    return Math.round((num / 1_000_000) * 10) / 10;
  }
  return Math.round(num * 10) / 10;
}

export function calculateAverageFans(
  gains: MonthlyGains,
  statuses?: MonthlyStatuses
): number {
  const entries: Array<{ val: number | null; status?: MonthStatusFlag }> = [
    { val: gains.month3, status: statuses?.month3 },
    { val: gains.month2, status: statuses?.month2 },
    { val: gains.month1, status: statuses?.month1 },
  ];

  // Rata-rata gain/fans dari bulan aktif yang datanya tersedia
  const activeValues = entries
    .filter((e) => e.status !== "left" && e.val !== null && e.val > 0)
    .map((e) => e.val as number);

  if (activeValues.length === 0) return 0;
  const sum = activeValues.reduce((acc, v) => acc + v, 0);
  return sum / activeValues.length;
}

export function calculateTargetPercentage(avgFans: number, targetFans: number): number {
  if (targetFans <= 0) return 0;
  return (avgFans / targetFans) * 100;
}

export function hasAnyMonthData(gains: MonthlyGains): boolean {
  return (
    (gains.month3 !== null && gains.month3 > 0) ||
    (gains.month2 !== null && gains.month2 > 0) ||
    (gains.month1 !== null && gains.month1 > 0)
  );
}

export function getMonthStatus(
  gain: number | null,
  targetFans: number,
  flag?: MonthStatusFlag
): StatusResult {
  if (flag === "left") {
    return { label: "LEFT / N/A", tone: "neutral" };
  }
  if (gain === null || gain <= 0) {
    return { label: "-", tone: "neutral" };
  }
  if (gain >= targetFans) {
    return { label: "PASS", tone: "pass" };
  }
  return { label: "BELOW", tone: "below" };
}

export function getOverallStatus(
  pctTarget: number,
  hasData: boolean
): StatusResult {
  if (!hasData) {
    return { label: "-", tone: "neutral" };
  }
  if (pctTarget >= 100) {
    return { label: "PASS", tone: "pass" };
  }
  if (pctTarget >= 80) {
    return { label: "WARNING", tone: "warning" };
  }
  return { label: "BELOW", tone: "below" };
}

export function summarizeMember(member: ClubMember, targetFans: number): MemberSummary {
  const avgFans = calculateAverageFans(member.monthlyGains, member.monthlyStatuses);
  const pctTarget = calculateTargetPercentage(avgFans, targetFans);
  const active = hasAnyMonthData(member.monthlyGains);
  const overallStatus = getOverallStatus(pctTarget, active);

  return {
    member,
    avgFans,
    pctTarget,
    overallStatus,
  };
}

export function getBottomAccounts(
  members: ClubMember[],
  targetFans: number,
  limit = 3
): MemberSummary[] {
  return members
    .filter((m) => m.isActive !== false && hasAnyMonthData(m.monthlyGains))
    .map((m) => summarizeMember(m, targetFans))
    .sort((a, b) => a.avgFans - b.avgFans)
    .slice(0, limit);
}

export function formatOneDecimal(value: number): string {
  return value.toFixed(1);
}
