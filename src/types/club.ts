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

export interface ClubMember {
  id: string;
  ign: string;
  trainerId?: string;
  totalFans?: number;
  monthlyGains: MonthlyGains;
  updatedAt: string;
}

export interface ClubData {
  circleId: string;
  circleName: string;
  targetFans: number;
  source: "uma.moe" | "imported" | "demo";
  lastSyncedAt: string;
  monthLabels: MonthLabels;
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
