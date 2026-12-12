import { readFile } from "node:fs/promises";
import sql from "mssql";
import { parse } from "csv-parse/sync";

const fields = [
  "id",
  "reference",
  "received_on",
  "deadline",
  "status",
  "client_company",
  "contact_name",
  "contact_email",
  "contact_phone",
  "client_location",
  "project_title",
  "project_scope",
  "notes",
  "document_path",
  "created_by",
  "created_by_email",
  "created_at",
  "updated_at",
];
const statuses = new Set(["new", "in_progress", "quoted", "won", "lost", "on_hold", "rejected"]);

function required(value, field, rowNumber) {
  const cleaned = value?.trim();
  if (!cleaned) throw new Error(`CSV row ${rowNumber}: ${field} is required`);
  return cleaned;
}

function nullable(value) {
  const cleaned = value?.trim();
  return cleaned ? cleaned : null;
}

function parseDateTime(value, field, rowNumber) {
  const date = new Date(required(value, field, rowNumber));
  if (Number.isNaN(date.getTime())) {
    throw new Error(`CSV row ${rowNumber}: ${field} is not a valid date/time`);
  }
  return date;
}

function parseUtcDateTime(value, field, rowNumber) {
  const date = parseDateTime(value, field, rowNumber);
  return new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
    date.getUTCMilliseconds(),
  );
}

function parseDate(value, rowNumber) {
  const input = required(value, "received_on", rowNumber);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  if (!match) throw new Error(`CSV row ${rowNumber}: received_on must use YYYY-MM-DD`);
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new Error(`CSV row ${rowNumber}: received_on is not a valid calendar date`);
  }
  return date;
}

function getDatabaseConfig() {
  const serverValue = process.env["SQLSERVER_SERVER"];
  const database = process.env["SQLSERVER_DATABASE"];
  const user = process.env["SQLSERVER_USER"];
  const password = process.env["SQLSERVER_PASSWORD"];
  if (!serverValue || !database || !user || !password) {
    throw new Error(
      "Set SQLSERVER_SERVER, SQLSERVER_DATABASE, SQLSERVER_USER, and SQLSERVER_PASSWORD in .env",
    );
  }

  const [server, instanceName] = serverValue.split("\\", 2);
  if (!server || (serverValue.includes("\\") && !instanceName)) {
    throw new Error("SQLSERVER_SERVER must be a host or host\\instance");
  }
  const port = process.env["SQLSERVER_PORT"] ? Number(process.env["SQLSERVER_PORT"]) : undefined;
  if (port !== undefined && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error("SQLSERVER_PORT must be a valid TCP port");
  }
  if (instanceName && port !== undefined) {
    throw new Error("Set either a SQL Server instance name or SQLSERVER_PORT, not both");
  }

  return {
    server,
    database,
    user,
    password,
    ...(port === undefined ? {} : { port }),
    options: {
      encrypt: process.env["SQLSERVER_ENCRYPT"] === "true",
      trustServerCertificate: process.env["SQLSERVER_TRUST_SERVER_CERTIFICATE"] === "true",
      useUTC: false,
      ...(instanceName ? { instanceName } : {}),
    },
  };
}

async function main() {
  const filePath = process.argv[2];
  if (!filePath) throw new Error("Usage: npm run import:enquiries -- <supabase-export.csv>");

  const csv = await readFile(filePath, "utf8");
  const records = parse(csv, {
    bom: true,
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
  if (records.length === 0) {
    console.log("The CSV contains no enquiry rows.");
    return;
  }

  const headers = Object.keys(records[0]);
  const missingHeaders = fields.filter((field) => !headers.includes(field));
  if (missingHeaders.length) {
    throw new Error(`CSV is missing required column(s): ${missingHeaders.join(", ")}`);
  }

  const pool = await new sql.ConnectionPool(getDatabaseConfig()).connect();
  const transaction = new sql.Transaction(pool);
  let inserted = 0;
  let skipped = 0;
  let transactionStarted = false;
  try {
    await transaction.begin();
    transactionStarted = true;
    for (const [index, record] of records.entries()) {
      const rowNumber = index + 2;
      const status = required(record.status, "status", rowNumber);
      if (!statuses.has(status))
        throw new Error(`CSV row ${rowNumber}: unknown status "${status}"`);
      const id = required(record.id, "id", rowNumber);
      if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) {
        throw new Error(`CSV row ${rowNumber}: id must be a UUID`);
      }

      const request = new sql.Request(transaction);
      request
        .input("id", sql.UniqueIdentifier, id)
        .input("reference", sql.NVarChar(64), required(record.reference, "reference", rowNumber))
        .input("received_on", sql.Date, parseDate(record.received_on, rowNumber))
        .input("deadline", sql.DateTime2, parseDateTime(record.deadline, "deadline", rowNumber))
        .input("status", sql.VarChar(20), status)
        .input(
          "client_company",
          sql.NVarChar(200),
          required(record.client_company, "client_company", rowNumber),
        )
        .input("contact_name", sql.NVarChar(200), nullable(record.contact_name))
        .input("contact_email", sql.NVarChar(320), nullable(record.contact_email))
        .input("contact_phone", sql.NVarChar(100), nullable(record.contact_phone))
        .input("client_location", sql.NVarChar(300), nullable(record.client_location))
        .input(
          "project_title",
          sql.NVarChar(300),
          required(record.project_title, "project_title", rowNumber),
        )
        .input("project_scope", sql.NVarChar(sql.MAX), nullable(record.project_scope))
        .input("notes", sql.NVarChar(sql.MAX), nullable(record.notes))
        .input("document_path", sql.NVarChar(1000), nullable(record.document_path))
        .input("created_by", sql.NVarChar(255), nullable(record.created_by))
        .input("created_by_email", sql.NVarChar(320), nullable(record.created_by_email))
        .input(
          "created_at",
          sql.DateTime2,
          parseUtcDateTime(record.created_at, "created_at", rowNumber),
        )
        .input(
          "updated_at",
          sql.DateTime2,
          parseUtcDateTime(record.updated_at, "updated_at", rowNumber),
        );
      const result = await request.query(`
        IF EXISTS (SELECT 1 FROM dbo.enquiries WHERE id = @id)
          SELECT CAST(0 AS bit) AS inserted;
        ELSE
        BEGIN
          INSERT INTO dbo.enquiries (
            id, reference, received_on, deadline, status, client_company,
            contact_name, contact_email, contact_phone, client_location,
            project_title, project_scope, notes, document_path, created_by,
            created_by_email, created_at, updated_at
          )
          VALUES (
            @id, @reference, @received_on, @deadline, @status, @client_company,
            @contact_name, @contact_email, @contact_phone, @client_location,
            @project_title, @project_scope, @notes, @document_path, @created_by,
            @created_by_email, @created_at, @updated_at
          );
          SELECT CAST(1 AS bit) AS inserted;
        END
      `);
      if (result.recordset[0]?.inserted) inserted += 1;
      else skipped += 1;
    }
    await transaction.commit();
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) await transaction.rollback();
    throw error;
  } finally {
    await pool.close();
  }

  console.log(`Imported ${inserted} enquiries; skipped ${skipped} existing IDs.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
