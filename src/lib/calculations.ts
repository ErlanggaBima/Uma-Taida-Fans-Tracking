import { ClubMember, MemberSummary, MonthlyGains, StatusResult } from "@/types/club";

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

export function calculateAverageFans(gains: MonthlyGains): number {
  const m3 = gains.month3 ?? 0;
  const m2 = gains.month2 ?? 0;
  const m1 = gains.month1 ?? 0;
  return (m3 + m2 + m1) / 3;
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

export function getMonthStatus(gain: number | null, targetFans: number): StatusResult {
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
  return { label: "KICK RISK", tone: "danger" };
}

export function summarizeMember(member: ClubMember, targetFans: number): MemberSummary {
  const avgFans = calculateAverageFans(member.monthlyGains);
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
    .map((m) => summarizeMember(m, targetFans))
    .sort((a, b) => a.avgFans - b.avgFans)
    .slice(0, limit);
}

export function formatOneDecimal(value: number): string {
  return value.toFixed(1);
}
