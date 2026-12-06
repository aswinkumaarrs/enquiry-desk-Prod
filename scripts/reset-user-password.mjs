import sql from "mssql";
import { createPasswordHash } from "../src/lib/password-hash.server.mjs";

function promptHidden(label) {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== "function") {
    throw new Error("Run this command from an interactive terminal to enter the password safely.");
  }

  return new Promise((resolve, reject) => {
    let value = "";
    const previousRawMode = input.isRaw;
    process.stdout.write(label);

    function finish(error) {
      input.off("data", onData);
      input.setRawMode(previousRawMode ?? false);
      input.pause();
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    }

    function onData(chunk) {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") {
          finish(new Error("Password entry cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          finish();
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
        } else if (character >= " ") {
          value += character;
        }
      }
    }

    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
  });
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
      ...(instanceName ? { instanceName } : {}),
    },
  };
}

async function main() {
  if (process.argv.length !== 3) {
    throw new Error("Usage: npm run reset-user-password -- <username-or-email>");
  }

  const identifier = process.argv[2]?.trim().toLowerCase();
  if (!identifier || !/^(?:[a-z0-9._-]{3,64}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(identifier)) {
    throw new Error("Usage: npm run reset-user-password -- <username-or-email>");
  }

  const password = await promptHidden("New password (minimum 12 characters): ");
  if (password.length < 12) throw new Error("Password must contain at least 12 characters.");
  const confirmation = await promptHidden("Confirm password: ");
  if (password !== confirmation) throw new Error("The passwords do not match.");
  const { salt, hash } = await createPasswordHash(password);

  const pool = await new sql.ConnectionPool(getDatabaseConfig()).connect();
  try {
    const accounts = await pool.request().input("identifier", sql.NVarChar(320), identifier).query(`
        SELECT id, username, is_active
        FROM dbo.app_users
        WHERE LOWER(username) = @identifier OR LOWER(email) = @identifier
      `);
    const account = accounts.recordset[0];
    if (!account) throw new Error("No Enquiry Desk account matched that username or email.");
    if (accounts.recordset.length !== 1) {
      throw new Error("More than one account matched; use the exact username or email.");
    }
    if (!account.is_active) {
      throw new Error("The account is inactive; resetting its password will not reactivate it.");
    }

    const result = await pool
      .request()
      .input("id", sql.UniqueIdentifier, account.id)
      .input("salt", sql.VarBinary(16), salt)
      .input("password_hash", sql.VarBinary(64), hash).query(`
        UPDATE dbo.app_users
        SET password_salt = @salt, password_hash = @password_hash
        WHERE id = @id
      `);
    if (result.rowsAffected[0] !== 1) {
      throw new Error("The account password was not updated.");
    }

    console.log(`Password reset for Enquiry Desk account "${account.username}".`);
  } finally {
    await pool.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
