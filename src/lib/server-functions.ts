import { createServerFn } from "@tanstack/react-start";
import { clearSession } from "@tanstack/react-start/server";
import { z } from "zod";
import { getSession, getSessionConfig, getSessionUser } from "@/lib/auth.server";
import { getDatabase, isTeamMember } from "@/lib/database.server";
import { verifyPassword } from "@/lib/password-hash.server.mjs";
import type { Enquiry, EnquiryInput, EnquiryStatus } from "@/lib/enquiries";
import {
  MEDICAL_REPORT_STATUSES,
  OFFER_LETTER_STATUSES,
  RECRUITMENT_OCCUPATIONS,
  SHORTLISTED_STATUSES,
  VISA_STATUSES,
  type RecruitmentCandidate,
  type RecruitmentCandidateInput,
  type RecruitmentStatusUpdate,
} from "@/lib/recruitment";
import nodemailer from "nodemailer";
import sql from "mssql";

const enquiryStatuses = [
  "new",
  "in_progress",
  "quoted",
  "won",
  "lost",
  "on_hold",
  "rejected",
] as const;
const subcontractorCategories = [
  "furniture",
  "doors",
  "gypsum",
  "glass",
  "floor_polishing",
  "lighting",
  "others",
] as const;
const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3)
    .max(320)
    .regex(/^(?:[a-zA-Z0-9._-]{3,64}|[^\s@]+@[^\s@]+\.[^\s@]+)$/),
  password: z.string().min(1).max(1024),
});
const enquirySchema = z.object({
  reference: z.string().trim().min(1).max(64),
  received_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  deadline: z.string().min(1).max(40),
  status: z.enum(enquiryStatuses),
  client_company: z.string().trim().min(1).max(200),
  contact_name: z.string().nullable(),
  contact_email: z.string().email().nullable().or(z.literal("")),
  contact_phone: z.string().nullable(),
  client_location: z.string().nullable(),
  project_title: z.string().trim().min(1).max(300),
  project_scope: z.string().nullable(),
  notes: z.string().nullable(),
  document_path: z.string().nullable(),
});
const subcontractorSchema = z.object({
  category: z.enum(subcontractorCategories),
  company_name: z.string().trim().min(1).max(200),
  contact_name: z.string().trim().max(200).nullable(),
  contact_email: z.string().trim().email().max(320).nullable().or(z.literal("")),
  contact_phone: z.string().trim().max(100).nullable(),
  location: z.string().trim().max(300).nullable(),
  notes: z.string().trim().max(2000).nullable(),
  company_profile_path: z.string().trim().max(1000).nullable(),
});
const recruitmentCandidateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  occupation: z.enum(RECRUITMENT_OCCUPATIONS),
});
const recruitmentStatusUpdateSchema = z.discriminatedUnion("field", [
  z.object({
    id: z.string().uuid(),
    field: z.literal("occupation"),
    value: z.enum(RECRUITMENT_OCCUPATIONS),
  }),
  z.object({
    id: z.string().uuid(),
    field: z.literal("shortlisted"),
    value: z.enum(SHORTLISTED_STATUSES),
  }),
  z.object({
    id: z.string().uuid(),
    field: z.literal("offer_letter"),
    value: z.enum(OFFER_LETTER_STATUSES),
  }),
  z.object({
    id: z.string().uuid(),
    field: z.literal("medical_report"),
    value: z.enum(MEDICAL_REPORT_STATUSES),
  }),
  z.object({
    id: z.string().uuid(),
    field: z.literal("visa"),
    value: z.enum(VISA_STATUSES),
  }),
]);

function parseSqlDate(value: string): Date {
  const [yearText, monthText, dayText] = value.split("-");
  if (!yearText || !monthText || !dayText) {
    throw new Error("received_on must use YYYY-MM-DD");
  }
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new Error("received_on must be a valid calendar date");
  }
  return date;
}

async function requireTeamMember() {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");
  if (!(await isActiveAppUser(user.id))) throw new Error("Unauthorized");
  if (!(await isTeamMember(user.email))) throw new Error("Forbidden: team membership is required");
  return user;
}

async function requireAdmin() {
  const user = await requireTeamMember();
  if (user.email.toLowerCase() !== "ariesoman@gmail.com") {
    throw new Error("Forbidden: administrator access is required");
  }
  return user;
}

async function isActiveAppUser(id: string): Promise<boolean> {
  const db = await getDatabase();
  const result = await db
    .request()
    .input("id", sql.UniqueIdentifier, id)
    .query<{ is_active: boolean }>("SELECT is_active FROM dbo.app_users WHERE id = @id");
  return result.recordset[0]?.is_active === true;
}

const invalidPasswordSalt = Buffer.alloc(16, 0x5a);
const invalidPasswordHash = Buffer.alloc(64, 0xa5);

const enquirySelect = `
  id, reference,
  CONVERT(varchar(10), received_on, 23) AS received_on,
  CONVERT(varchar(33), deadline, 126) AS deadline,
  status, client_company, contact_name, contact_email, contact_phone,
  client_location, project_title, project_scope, notes, document_path,
  created_by, created_by_email,
  CONVERT(varchar(33), created_at, 126) + 'Z' AS created_at,
  CONVERT(varchar(33), updated_at, 126) + 'Z' AS updated_at
`;

export const getAccess = createServerFn({ method: "GET" }).handler(async () => {
  const user = await getSessionUser();
  if (!user) return { user: null, isTeamMember: false, isAdmin: false };
  if (!(await isActiveAppUser(user.id))) {
    await clearSession(getSessionConfig());
    return { user: null, isTeamMember: false, isAdmin: false };
  }
  return {
    user,
    isTeamMember: await isTeamMember(user.email),
    isAdmin: user.email.toLowerCase() === "ariesoman@gmail.com",
  };
});

export const signIn = createServerFn({ method: "POST" })
  .validator((input: { identifier: string; password: string }) => loginSchema.parse(input))
  .handler(async ({ data }) => {
    const db = await getDatabase();
    const result = await db
      .request()
      .input("identifier", sql.NVarChar(320), data.identifier.toLowerCase()).query<{
      id: string;
      username: string;
      email: string;
      password_salt: Buffer;
      password_hash: Buffer;
      is_active: boolean;
    }>(`
        SELECT id, username, email, password_salt, password_hash, is_active
        FROM dbo.app_users
        WHERE LOWER(username) = @identifier OR LOWER(email) = @identifier
      `);
    const account = result.recordset[0];
    const passwordMatches = await verifyPassword(
      data.password,
      account?.password_salt ?? invalidPasswordSalt,
      account?.password_hash ?? invalidPasswordHash,
    );
    if (!account || !account.is_active || !passwordMatches) {
      throw new Error("Invalid username or password.");
    }

    const session = await getSession();
    await session.update({
      user: {
        id: account.id,
        username: account.username,
        email: account.email,
      },
    });
    return { isTeamMember: await isTeamMember(account.email) };
  });

export const signOut = createServerFn({ method: "POST" }).handler(async () => {
  await clearSession(getSessionConfig());
  return { success: true };
});

export const listEnquiries = createServerFn({ method: "GET" }).handler(async () => {
  await requireTeamMember();
  const db = await getDatabase();
  const result = await db
    .request()
    .query<Enquiry>(`SELECT ${enquirySelect} FROM dbo.enquiries ORDER BY reference DESC`);
  return result.recordset;
});

export const getEnquiry = createServerFn({ method: "GET" })
  .validator((id: string) => z.string().uuid().parse(id))
  .handler(async ({ data }) => {
    await requireTeamMember();
    const db = await getDatabase();
    const result = await db
      .request()
      .input("id", sql.UniqueIdentifier, data)
      .query<Enquiry>(`SELECT ${enquirySelect} FROM dbo.enquiries WHERE id = @id`);
    return result.recordset[0] ?? null;
  });

export const createEnquiry = createServerFn({ method: "POST" })
  .validator((input: EnquiryInput) => enquirySchema.parse(input))
  .handler(async ({ data }) => {
    const user = await requireAdmin();
    const db = await getDatabase();
    const result = await db
      .request()
      .input("reference", sql.NVarChar(64), data.reference)
      .input("received_on", sql.Date, parseSqlDate(data.received_on))
      .input("deadline", sql.DateTime2, data.deadline)
      .input("status", sql.VarChar(20), data.status)
      .input("client_company", sql.NVarChar(200), data.client_company)
      .input("contact_name", sql.NVarChar(200), data.contact_name)
      .input("contact_email", sql.NVarChar(320), data.contact_email || null)
      .input("contact_phone", sql.NVarChar(100), data.contact_phone)
      .input("client_location", sql.NVarChar(300), data.client_location)
      .input("project_title", sql.NVarChar(300), data.project_title)
      .input("project_scope", sql.NVarChar(sql.MAX), data.project_scope)
      .input("notes", sql.NVarChar(sql.MAX), data.notes)
      .input("document_path", sql.NVarChar(1000), data.document_path)
      .input("created_by", sql.NVarChar(255), user.id)
      .input("created_by_email", sql.NVarChar(320), user.email).query<{ id: string }>(`
        INSERT INTO dbo.enquiries (
          reference, received_on, deadline, status, client_company, contact_name,
          contact_email, contact_phone, client_location, project_title, project_scope,
          notes, document_path, created_by, created_by_email
        )
        OUTPUT inserted.id
        VALUES (
          @reference, @received_on, @deadline, @status, @client_company, @contact_name,
          @contact_email, @contact_phone, @client_location, @project_title, @project_scope,
          @notes, @document_path, @created_by, @created_by_email
        )
      `);
    const id = result.recordset[0]?.id;
    if (!id) throw new Error("SQL Server did not return the new enquiry ID");
    return { id };
  });

export const updateEnquiry = createServerFn({ method: "POST" })
  .validator((input: { id: string; values: EnquiryInput }) =>
    z.object({ id: z.string().uuid(), values: enquirySchema }).parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const db = await getDatabase();
    const values = data.values;
    const result = await db
      .request()
      .input("id", sql.UniqueIdentifier, data.id)
      .input("reference", sql.NVarChar(64), values.reference)
      .input("received_on", sql.Date, parseSqlDate(values.received_on))
      .input("deadline", sql.DateTime2, values.deadline)
      .input("status", sql.VarChar(20), values.status)
      .input("client_company", sql.NVarChar(200), values.client_company)
      .input("contact_name", sql.NVarChar(200), values.contact_name)
      .input("contact_email", sql.NVarChar(320), values.contact_email || null)
      .input("contact_phone", sql.NVarChar(100), values.contact_phone)
      .input("client_location", sql.NVarChar(300), values.client_location)
      .input("project_title", sql.NVarChar(300), values.project_title)
      .input("project_scope", sql.NVarChar(sql.MAX), values.project_scope)
      .input("notes", sql.NVarChar(sql.MAX), values.notes)
      .input("document_path", sql.NVarChar(1000), values.document_path).query<{ id: string }>(`
        UPDATE dbo.enquiries SET
          reference = @reference, received_on = @received_on, deadline = @deadline,
          status = @status, client_company = @client_company, contact_name = @contact_name,
          contact_email = @contact_email, contact_phone = @contact_phone,
          client_location = @client_location, project_title = @project_title,
          project_scope = @project_scope, notes = @notes, document_path = @document_path,
          updated_at = SYSUTCDATETIME()
        OUTPUT inserted.id
        WHERE id = @id
      `);
    if (!result.recordset[0]) throw new Error("Enquiry not found");
    return { success: true };
  });

export const updateEnquiryStatus = createServerFn({ method: "POST" })
  .validator((input: { id: string; status: EnquiryStatus }) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(enquiryStatuses),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const db = await getDatabase();
    const result = await db
      .request()
      .input("id", sql.UniqueIdentifier, data.id)
      .input("status", sql.VarChar(20), data.status).query<{ id: string }>(`
        UPDATE dbo.enquiries
        SET status = @status, updated_at = SYSUTCDATETIME()
        OUTPUT inserted.id
        WHERE id = @id
      `);
    if (!result.recordset[0]) throw new Error("Enquiry not found");
    return { success: true };
  });

export const sendEnquiryReminder = createServerFn({ method: "POST" })
  .validator((id: string) => z.string().uuid().parse(id))
  .handler(async ({ data }) => {
    await requireAdmin();
    const host = process.env["SMTP_HOST"];
    const from = process.env["SMTP_FROM"];
    const portText = process.env["SMTP_PORT"] ?? "587";
    const secureText = process.env["SMTP_SECURE"] ?? "false";
    const user = process.env["SMTP_USER"];
    const password = process.env["SMTP_PASSWORD"];

    if (!host || !from) {
      throw new Error("Email is not configured. Set SMTP_HOST and SMTP_FROM.");
    }
    const port = Number(portText);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("SMTP_PORT must be a valid TCP port.");
    }
    if (secureText !== "true" && secureText !== "false") {
      throw new Error("SMTP_SECURE must be true or false.");
    }
    if ((user && !password) || (!user && password)) {
      throw new Error("Set both SMTP_USER and SMTP_PASSWORD, or leave both empty.");
    }

    const db = await getDatabase();
    const result = await db.request().input("id", sql.UniqueIdentifier, data).query<{
      reference: string;
      client_company: string;
      project_title: string;
      deadline: string;
    }>(`
        SELECT reference, client_company, project_title,
          CONVERT(varchar(33), deadline, 126) AS deadline
        FROM dbo.enquiries
        WHERE id = @id
      `);
    const enquiry = result.recordset[0];
    if (!enquiry) throw new Error("Enquiry not found");

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: secureText === "true",
      ...(user && password ? { auth: { user, pass: password } } : {}),
    });
    const deadline = enquiry.deadline.replace("T", " ").slice(0, 16);
    await transporter.sendMail({
      from,
      to: "ask@ariesoman.com",
      subject: `Deadline approaching — ${enquiry.reference}`,
      text: [
        "An enquiry deadline is coming up.",
        "",
        `Reference: ${enquiry.reference}`,
        `Client: ${enquiry.client_company}`,
        `Project: ${enquiry.project_title}`,
        `Deadline: ${deadline}`,
      ].join("\n"),
    });
    return { success: true };
  });

export const deleteEnquiry = createServerFn({ method: "POST" })
  .validator((id: string) => z.string().uuid().parse(id))
  .handler(async ({ data }) => {
    await requireAdmin();
    const db = await getDatabase();
    const result = await db
      .request()
      .input("id", sql.UniqueIdentifier, data)
      .query("DELETE FROM dbo.enquiries WHERE id = @id");
    if (result.rowsAffected[0] === 0) throw new Error("Enquiry not found");
    return { success: true };
  });

export type Subcontractor = {
  id: string;
  category: (typeof subcontractorCategories)[number];
  company_name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  location: string | null;
  notes: string | null;
  company_profile_path: string | null;
  created_at: string;
};

export type SubcontractorInput = Omit<Subcontractor, "id" | "created_at">;

export const listSubcontractors = createServerFn({ method: "GET" }).handler(async () => {
  await requireTeamMember();
  const db = await getDatabase();
  const result = await db.request().execute<Subcontractor>("dbo.list_subcontractors");
  return result.recordset;
});

export const createSubcontractor = createServerFn({ method: "POST" })
  .validator((input: SubcontractorInput) => subcontractorSchema.parse(input))
  .handler(async ({ data }) => {
    const user = await requireAdmin();
    const db = await getDatabase();
    const result = await db
      .request()
      .input("category", sql.VarChar(24), data.category)
      .input("company_name", sql.NVarChar(200), data.company_name)
      .input("contact_name", sql.NVarChar(200), data.contact_name || null)
      .input("contact_email", sql.NVarChar(320), data.contact_email || null)
      .input("contact_phone", sql.NVarChar(100), data.contact_phone || null)
      .input("location", sql.NVarChar(300), data.location || null)
      .input("notes", sql.NVarChar(2000), data.notes || null)
      .input("company_profile_path", sql.NVarChar(1000), data.company_profile_path || null)
      .input("created_by", sql.UniqueIdentifier, user.id)
      .execute<{ id: string }>("dbo.create_subcontractor");
    const id = result.recordset[0]?.id;
    if (!id) throw new Error("SQL Server did not return the new subcontractor ID");
    return { id };
  });

export const listRecruitmentCandidates = createServerFn({ method: "GET" }).handler(async () => {
  await requireTeamMember();
  const db = await getDatabase();
  const result = await db
    .request()
    .execute<RecruitmentCandidate>("dbo.list_recruitment_candidates");
  return result.recordset;
});

export const createRecruitmentCandidate = createServerFn({ method: "POST" })
  .validator((input: RecruitmentCandidateInput) => recruitmentCandidateSchema.parse(input))
  .handler(async ({ data }) => {
    const user = await requireAdmin();
    const db = await getDatabase();
    const result = await db
      .request()
      .input("name", sql.NVarChar(200), data.name)
      .input("occupation", sql.VarChar(32), data.occupation)
      .input("created_by", sql.UniqueIdentifier, user.id)
      .execute<{ id: string }>("dbo.create_recruitment_candidate");
    const id = result.recordset[0]?.id;
    if (!id) throw new Error("SQL Server did not return the new candidate ID");
    return { id };
  });

export const updateRecruitmentStatus = createServerFn({ method: "POST" })
  .validator((input: RecruitmentStatusUpdate) => recruitmentStatusUpdateSchema.parse(input))
  .handler(async ({ data }) => {
    await requireAdmin();
    const db = await getDatabase();
    const result = await db
      .request()
      .input("id", sql.UniqueIdentifier, data.id)
      .input("field", sql.VarChar(20), data.field)
      .input("value", sql.VarChar(20), data.value)
      .execute<{ id: string }>("dbo.update_recruitment_status");
    if (!result.recordset[0]) throw new Error("Recruitment candidate not found");
    return { success: true };
  });
