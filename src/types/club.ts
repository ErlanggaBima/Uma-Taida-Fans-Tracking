export interface MonthLabels {
  month3: string;
  month2: string;
  month1: string;
}

export interface MonthlyGains {
  month3: number | null;
  month2: number | null;
  month1: number | null;
}

export type MonthStatusFlag = "active" | "left" | "missing";

export interface MonthlyStatuses {
  month3: MonthStatusFlag;
  month2: MonthStatusFlag;
  month1: MonthStatusFlag;
}

export type PeriodMode = "current" | "completed";

export interface ClubMember {
  id: string;
  ign: string;
  normalizedIgn?: string;
  trainerId?: string;
  totalFans?: number;
  todayGain?: number;
  dailyGain?: number;
  monthlyGainExact?: number;
  isActive?: boolean;
  monthlyGains: MonthlyGains;
  monthlyStatuses?: MonthlyStatuses;
  updatedAt: string;
}

export interface ClubData {
  circleId: string;
  circleName: string;
  comment?: string;
  leaderName?: string;
  monthlyRank?: number;
  monthlyPoint?: number;
  livePoints?: number;
  targetFans: number;
  source: "uma.moe" | "imported" | "demo" | "data-json";
  lastSyncedAt: string;
  monthLabels: MonthLabels;
  periodMode?: PeriodMode;
  availableMonths?: string[];
  members: ClubMember[];
}

export type StatusTone = "neutral" | "pass" | "warning" | "below" | "danger";

export interface StatusResult {
  label: string;
  tone: StatusTone;
}

export interface MemberSummary {
  member: ClubMember;
  avgFans: number;
  pctTarget: number;
  overallStatus: StatusResult;
}
