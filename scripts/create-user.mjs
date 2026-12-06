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
  const [usernameInput, emailInput] = process.argv.slice(2);
  const username = usernameInput?.trim().toLowerCase();
  const email = emailInput?.trim().toLowerCase();
  if (
    !username ||
    !email ||
    !/^[a-z0-9._-]{3,64}$/.test(username) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error("Usage: npm run create-user -- <username> <email>");
  }

  const password = await promptHidden("New password (minimum 12 characters): ");
  if (password.length < 12) throw new Error("Password must contain at least 12 characters.");
  const confirmation = await promptHidden("Confirm password: ");
  if (password !== confirmation) throw new Error("The passwords do not match.");
  const { salt, hash } = await createPasswordHash(password);

  const pool = await new sql.ConnectionPool(getDatabaseConfig()).connect();
  const transaction = new sql.Transaction(pool);
  let transactionStarted = false;
  try {
    await transaction.begin();
    transactionStarted = true;
    await new sql.Request(transaction)
      .input("username", sql.NVarChar(64), username)
      .input("email", sql.NVarChar(320), email)
      .input("salt", sql.VarBinary(16), salt)
      .input("password_hash", sql.VarBinary(64), hash).query(`
        INSERT INTO dbo.app_users (username, email, password_salt, password_hash)
        VALUES (@username, @email, @salt, @password_hash);

        IF NOT EXISTS (
          SELECT 1 FROM dbo.team_members WHERE LOWER(email) = LOWER(@email)
        )
          INSERT INTO dbo.team_members (email) VALUES (@email);
      `);
    await transaction.commit();
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) await transaction.rollback();
    throw error;
  } finally {
    await pool.close();
  }

  console.log(`Created approved Enquiry Desk account "${username}".`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
