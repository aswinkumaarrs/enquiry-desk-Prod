
import sql from "mssql";

let poolPromise: Promise<sql.ConnectionPool> | undefined;

function getConfig(): sql.config {
  const server = process.env["SQLSERVER_SERVER"];
  const database = process.env["SQLSERVER_DATABASE"];
  const user = process.env["SQLSERVER_USER"];
  const password = process.env["SQLSERVER_PASSWORD"];

  if (!server || !database || !user || !password) {
    throw new Error("Missing SQL Server environment variables");
  }

  return {
  server,
  port: Number(process.env["SQLSERVER_PORT"] || 1433),
  database,
  user,
  password,

  connectionTimeout: 30000,
  requestTimeout: 30000,

  pool: {
    min: 0,
    max: 10,
    idleTimeoutMillis: 30000,
  },

  options: {
    encrypt: true,
    trustServerCertificate: false,
    useUTC: false,
  },
};
}

export async function getDatabase(): Promise<sql.ConnectionPool> {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(getConfig())
      .connect()
      .catch((error: unknown) => {
        poolPromise = undefined;
        throw error;
      });
  }

  return poolPromise;
}

export async function isTeamMember(email: string): Promise<boolean> {
  const db = await getDatabase();

  const result = await db
    .request()
    .input("email", sql.NVarChar(320), email.trim().toLowerCase())
    .query<{ is_member: boolean }>(
      "SELECT dbo.is_team_member(@email) AS is_member"
    );

  return result.recordset[0]?.is_member === true;
}
