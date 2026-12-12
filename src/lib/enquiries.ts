import { queryOptions } from "@tanstack/react-query";
import { getEnquiry, listEnquiries } from "@/lib/server-functions";

export type EnquiryStatus =
  "new" | "in_progress" | "quoted" | "won" | "lost" | "on_hold" | "rejected";

export type Enquiry = {
  id: string;
  reference: string;
  received_on: string;
  deadline: string;
  status: EnquiryStatus;
  client_company: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  client_location: string | null;
  project_title: string;
  project_scope: string | null;
  notes: string | null;
  document_path: string | null;
  created_by: string | null;
  created_by_email: string | null;
  created_at: string;
  updated_at: string;
};

export type EnquiryInput = Omit<
  Enquiry,
  "id" | "created_by" | "created_by_email" | "created_at" | "updated_at"
>;

export const STATUSES: { value: EnquiryStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "in_progress", label: "In progress" },
  { value: "quoted", label: "Quoted" },
  { value: "on_hold", label: "On hold" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
  { value: "rejected", label: "Rejected" },
];

export const statusLabel = (s: string) => STATUSES.find((x) => x.value === s)?.label ?? s;

export const enquiriesQuery = queryOptions({
  queryKey: ["enquiries"],
  queryFn: () => listEnquiries(),
});

export const enquiryQuery = (id: string) =>
  queryOptions({
    queryKey: ["enquiries", id],
    queryFn: () => getEnquiry({ data: id }),
  });

export function suggestReference() {
  const d = new Date();
  const yymm = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}`;
  const n = Math.floor(100 + Math.random() * 900);
  return `ENQ-${yymm}-${n}`;
}
