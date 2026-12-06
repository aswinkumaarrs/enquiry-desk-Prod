import sql from "mssql";

let poolPromise: Promise<sql.ConnectionPool> | undefined;

function getConfig(): sql.config {
  const serverValue = process.env["SQLSERVER_SERVER"];
  const database = process.env["SQLSERVER_DATABASE"];

  if (!serverValue || !database) {
    throw new Error("Missing SQL Server environment variables");
  }

  const [server, instanceName] = serverValue.split("\\", 2);
  if (!server || (serverValue.includes("\\") && !instanceName)) {
    throw new Error("SQLSERVER_SERVER must be a host or host\\instance");
  }

  const portValue = process.env["SQLSERVER_PORT"];
  const port = portValue ? Number(portValue) : undefined;
  if (port !== undefined && (!Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error("SQLSERVER_PORT must be a valid TCP port");
  }
  if (instanceName && port !== undefined) {
    throw new Error("Set either a SQL Server instance name or SQLSERVER_PORT, not both");
  }

  const user = process.env["SQLSERVER_USER"];
  const password = process.env["SQLSERVER_PASSWORD"];
  if (!user || !password) {
    throw new Error("Set SQLSERVER_USER and SQLSERVER_PASSWORD for SQL Server authentication");
  }

  console.log("DATABASE SERVER:", serverValue);
  console.log("DATABASE NAME:", database);
  console.log("AUTHENTICATION: SQL Server Authentication");

  return {
    server,
    ...(port === undefined ? {} : { port }),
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
      encrypt: process.env["SQLSERVER_ENCRYPT"] === "true",
      trustServerCertificate: process.env["SQLSERVER_TRUST_SERVER_CERTIFICATE"] === "true",
      useUTC: false,
      ...(instanceName ? { instanceName } : {}),
    },
  };
}

export async function getDatabase(): Promise<sql.ConnectionPool> {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(getConfig()).connect().catch((error: unknown) => {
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
    .query<{ is_member: boolean }>("SELECT dbo.is_team_member(@email) AS is_member");

  return result.recordset[0]?.is_member === true;
}
