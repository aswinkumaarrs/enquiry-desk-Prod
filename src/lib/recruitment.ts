export const RECRUITMENT_OCCUPATIONS = [
  "helper",
  "polisher",
  "finishing_foreman",
  "civil_engineer",
  "site_supervisor",
  "ac_technician",
  "electrician",
] as const;

export type RecruitmentOccupation = (typeof RECRUITMENT_OCCUPATIONS)[number];

export const RECRUITMENT_OCCUPATION_LABELS: Record<RecruitmentOccupation, string> = {
  helper: "Helper",
  polisher: "Polisher",
  finishing_foreman: "Finishing Foreman",
  civil_engineer: "Civil Engineer",
  site_supervisor: "Site Supervisor",
  ac_technician: "AC Technician",
  electrician: "Electrician",
};

export const SHORTLISTED_STATUSES = ["yes", "no"] as const;
export type ShortlistedStatus = (typeof SHORTLISTED_STATUSES)[number];
export const SHORTLISTED_LABELS: Record<ShortlistedStatus, string> = {
  yes: "Yes",
  no: "No",
};

export const OFFER_LETTER_STATUSES = ["waiting", "accepted", "rejected"] as const;
export type OfferLetterStatus = (typeof OFFER_LETTER_STATUSES)[number];
export const OFFER_LETTER_LABELS: Record<OfferLetterStatus, string> = {
  waiting: "Waiting",
  accepted: "Accepted",
  rejected: "Rejected",
};

export const MEDICAL_REPORT_STATUSES = ["received", "not_yet"] as const;
export type MedicalReportStatus = (typeof MEDICAL_REPORT_STATUSES)[number];
export const MEDICAL_REPORT_LABELS: Record<MedicalReportStatus, string> = {
  received: "Received",
  not_yet: "Not Yet",
};

export const VISA_STATUSES = ["applied", "not_applied", "waiting"] as const;
export type VisaStatus = (typeof VISA_STATUSES)[number];
export const VISA_LABELS: Record<VisaStatus, string> = {
  applied: "Applied",
  not_applied: "Not Applied",
  waiting: "Waiting",
};

export type RecruitmentCandidate = {
  id: string;
  name: string;
  occupation: RecruitmentOccupation;
  shortlisted: ShortlistedStatus;
  offer_letter: OfferLetterStatus;
  medical_report: MedicalReportStatus;
  visa: VisaStatus;
  created_at: string;
};

export type RecruitmentCandidateInput = Pick<RecruitmentCandidate, "name" | "occupation">;

export type RecruitmentStatusUpdate =
  | { id: string; field: "occupation"; value: RecruitmentOccupation }
  | { id: string; field: "shortlisted"; value: ShortlistedStatus }
  | { id: string; field: "offer_letter"; value: OfferLetterStatus }
  | { id: string; field: "medical_report"; value: MedicalReportStatus }
  | { id: string; field: "visa"; value: VisaStatus };
