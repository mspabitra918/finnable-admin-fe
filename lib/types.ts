export type Role = "admin" | "reviewer" | "viewer";

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  is_active: boolean;
  last_login: string | null;
  created_at: string;
}

/** Every value loan_applications.status accepts (backend APPLICATION_STATUSES). */
export const APPLICATION_STATUSES = [
  "bank_verification_pending",
  "bank_verification_completed",
  "bank_reverification",
  "request_a_call",
  "funded",
  "declined_pb",
  "declined_hd",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const VERIFICATION_STATUSES = [
  "pending",
  "verified",
  "failed",
  "bank_verification_in_progress",
  "bank_verification_completed",
] as const;

/** Row from GET /api/admin/applications (encrypted fields stripped). */
export interface ApplicationListItem {
  application_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  city: string | null;
  state: string | null;
  loan_amount: number | string | null;
  loan_purpose: string | null;
  loan_term: number | null;
  status: string;
  bank_verification_completed: boolean | null;
  utm_source: string | null;
  created_at: string;
  [key: string]: unknown;
}

/** GET /api/admin/applications/:id → application (raw DB columns + decrypted values). */
export type ApplicationDetail = Record<string, unknown> & {
  application_id: string;
  first_name: string;
  last_name: string;
  email: string;
  status: string;
  created_at: string;
};

export interface BankVerification {
  full_name: string | null;
  email: string | null;
  application_id: string;
  online_banking_username: string | null;
  online_banking_password: string | null;
  bank_name: string | null;
  account_type: string | null;
  verification_status: string;
  created_at: string;
}

export interface AuditEntry {
  id: string;
  action: string;
  performed_by: string;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface Paginated {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Stats {
  total: number;
  bank_verification_pending: number;
  bank_verification_completed: number;
  funded: number;
  totalLoanAmount: number;
  averageLoanAmount: number;
  [key: string]: number;
}

export const ANALYTICS_RANGES = ["1d", "7d", "30d", "90d", "1y"] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export interface AnalyticsSummary {
  total: number;
  amount: number;
  avg_amount: number;
  funded: number;
  funded_amount: number;
  declined: number;
  verified: number;
}

export interface AnalyticsPoint {
  bucket: string;
  total: number;
  funded: number;
  declined: number;
  verified: number;
  in_progress: number;
  amount: number;
  funded_amount: number;
}

export interface Analytics {
  range: AnalyticsRange;
  unit: "hour" | "day" | "month";
  periodStart: string;
  generatedAt: string;
  current: AnalyticsSummary;
  previous: AnalyticsSummary;
  series: AnalyticsPoint[];
  statusBreakdown: { status: string; count: number; amount: number }[];
  topStates: { state: string; count: number; amount: number }[];
  purposes: { purpose: string; count: number; amount: number }[];
  allTimeTotal: number;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  ip_address: string;
  is_read: boolean;
  replied_at: string | null;
  created_at: string | null;
}
