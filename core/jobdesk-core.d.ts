// Types for the shared core (jobdesk-core.js sets globalThis.JT). Sheet rows arrive as display strings.
export interface Row { [key: string]: string | number | undefined; _row?: number }

export interface App extends Row {
  id: string; company: string; title: string; location: string; work_arrangement: string; employment_type: string; salary: string;
  description: string; job_url: string; apply_url: string; source: string; applied_at: string; status: string; stage: string;
  status_source: string; last_status_update: string; last_email_at: string; first_response_at: string; milestones: string;
  recruiter_name: string; recruiter_contact: string; next_action: string; follow_up_date: string; events: string; notes: string;
  tags: string; skills: string; archived: string; discovery_id: string; gmail_threads: string; manual_fields: string;
  needs_review: string; review_reason: string; created_by: string; created_at: string; updated_at: string;
}
export interface Discovery extends Row {
  id: string; company: string; title: string; match_score: string; location: string; work_arrangement: string; salary: string;
  skills: string; matching_skills: string; gaps: string; why: string; description: string; discovered_at: string; deadline: string;
  apply_url: string; source_url: string; status: string; application_id: string;
}
export interface Email extends Row {
  message_id: string; thread_id: string; app_id: string; date: string; direction: string; from: string; subject: string;
  snippet: string; kind: string; confidence: string; company_guess: string; title_guess: string; review: string; view_url: string;
}
export interface Activity extends Row { id: string; ts: string; type: string; source: string; ref_type: string; ref_id: string; summary: string; detail: string }
export interface Setting extends Row { key: string; value: string; updated_at: string }

export interface Data { apps: App[]; discs: Discovery[]; emails: Email[]; activity: Activity[]; settings: Setting[]; account?: string }
export interface AppEvent { type: string; title: string; start?: string; deadline?: string }
export interface Upcoming { app: App; event: AppEvent; when: Date }
export interface Digest {
  reviewApps: App[]; reviewEmails: Email[]; upcoming: Upcoming[]; inMotion: App[]; newDiscoveries: Discovery[]; recentChanges: Activity[];
}
export interface Metrics {
  total: number; active: number; interviews: number; assessments: number; offers: number; rejections: number; responded: number;
  responseRate: number | null; interviewRate: number | null; rejectionRate: number | null; offerRate: number | null;
  medianDaysToResponse: number | null; respondedWithDate: number; perWeek: number | null;
}

export interface Core {
  PRIMARY: string[]; STAGES: string[]; STAGE_TO_PRIMARY: Record<string, string>; OPEN_STATUSES: string[]; TERMINAL_STATUSES: string[];
  DISCOVERY_STATUSES: string[]; ARRANGEMENTS: string[]; EMPLOYMENT: string[]; MIN_MATCH: number; GHOST_DAYS: number;
  parseBool(v: unknown): boolean;
  parseJSON<T>(v: unknown, fallback: T): T;
  parseDate(v: unknown): Date | null;
  parseList(v: unknown): string[];
  toISO(d?: Date): string;
  dayKey(d: Date): string;
  endOfDay(v: unknown): Date | null;
  normCompany(s: string): string;
  gmailUrl(account: string | undefined, threadId: string): string;
  titleSimilarity(a: string, b: string): number;
  defaultStageFor(status: string, stage?: string): string;
  filterApps(list: App[], f: Record<string, string>): App[];
  sortApps(list: App[], key: string): App[];
  filterDiscoveries(list: Discovery[], f: Record<string, string>): Discovery[];
  sortDiscoveries(list: Discovery[], key: string): Discovery[];
  computeMetrics(apps: App[], days: number, now: Date): Metrics;
  pipelineCounts(apps: App[]): { status: string; count: number }[];
  milestonesFor(app: App): string[];
  lastActivityAt(app: App): Date | null;
  ghostCandidates(apps: App[], now: Date): App[];
  statusLocked(app: App): boolean;
  statusForKind(kind: string): string;
  suggestedStatus(reason: string): string;
  needsReview(app: App): boolean;
  todayDigest(data: Data, now: Date): Digest;
  upcomingEvents(apps: App[], now: Date, limit?: number): Upcoming[];
  findDuplicateApplication(apps: App[], company: string, title: string): App | null;
}
