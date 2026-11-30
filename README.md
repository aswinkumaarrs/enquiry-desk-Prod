# Enquiry Desk

Enquiry Desk stores app accounts and enquiry data in SQL Server. Users sign in
with administrator-created usernames and passwords. The web app uses a
dedicated SQL Server login; the account-provisioning command uses Windows
Authentication when run from a Windows machine.

## Deploy to a Synology NAS (company network)

The app container runs on the NAS, while SQL Server can remain on a Windows
computer. That computer must stay powered on and reachable from the NAS.

1. On the Windows computer, install SQL Server Express or Developer. In SQL
   Server Configuration Manager, enable TCP/IP for the `MSSQLSERVER` instance,
   set its TCP port to `1433`, and restart the service. In SSMS, run
   `sql/setup.sql` to create the database and schema.
2. Give the Windows computer a reserved LAN IP address in your router. Enable
   SQL Server and Windows Authentication mode in SSMS (Server Properties >
   Security), then restart SQL Server. Create a dedicated SQL login for the
   app, map it to `EnquiryDesk`, and grant only the needed permissions:

   ```sql
   CREATE LOGIN [EnquiryDeskApp] WITH PASSWORD = 'Set-a-unique-strong-password',
     CHECK_POLICY = ON;
   GO
   USE [EnquiryDesk];
   CREATE USER [EnquiryDeskApp] FOR LOGIN [EnquiryDeskApp];
   GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.enquiries TO [EnquiryDeskApp];
   GRANT SELECT, INSERT ON dbo.team_members TO [EnquiryDeskApp];
   GRANT SELECT, INSERT ON dbo.app_users TO [EnquiryDeskApp];
   GRANT EXECUTE ON OBJECT::dbo.is_team_member TO [EnquiryDeskApp];
   ```

   Replace the example password with a unique secret. Add a Windows Firewall
   inbound TCP rule for port `1433`, scoped to the NAS's reserved IP only. Do
   not forward SQL Server or the app ports from your internet router.

3. On the Synology DS925+, install Container Manager. Copy the project files
   (including `Dockerfile` and `docker-compose.yml`) into a project folder on
   the NAS. Copy `.env.example` to `.env` in that folder and set:
   `SQLSERVER_SERVER` to the Windows computer's reserved LAN IP,
   `SQLSERVER_USER` and `SQLSERVER_PASSWORD` to the SQL login created above,
   and `SESSION_SECRET` to a newly generated random secret of at least 32
   characters. Keep `.env` private; it contains credentials.
4. In DSM, open Container Manager > Project, create a project using that folder
   and its `docker-compose.yml`, then build and start it. The app binds to NAS
   loopback port `3000` by default, not directly to the company LAN.
5. In DSM Login Portal > Advanced > Reverse Proxy, create an HTTPS reverse
   proxy from a company-only hostname (port `443`) to `http://127.0.0.1:3000`.
   Assign a TLS certificate trusted by company devices and configure internal
   DNS to resolve that hostname to the NAS. Employees should use the HTTPS URL.
   The production session cookie requires HTTPS.
6. Create an app account for each employee who should use Enquiry Desk. On a
   Windows computer with the project dependencies installed, configure its
   `.env` with the same SQL Server IP and database, then grant your Windows
   account the `app_users` and `team_members` permissions listed below. Run
   `npm run create-user -- <username> <employee-email>` in an interactive
   terminal. This creates their sign-in and approves their email for access.
   There is no public sign-up; company network access alone does not grant
   access to enquiry data.

For session-secret generation with Node.js:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Never commit `.env`. For administrators provisioning accounts from Windows,
connect to `localhost` in SSMS using Windows Authentication and grant the
Windows login returned by `SELECT SUSER_SNAME();` the required permissions
(replace `[MACHINE\User]` with that login):

```sql
USE [EnquiryDesk];
CREATE USER [MACHINE\User] FOR LOGIN [MACHINE\User];
GRANT SELECT, INSERT ON dbo.team_members TO [MACHINE\User];
GRANT SELECT, INSERT ON dbo.app_users TO [MACHINE\User];
```

## Local development

1. Run `sql/setup.sql` against your SQL Server instance in SSMS.
2. Copy `.env.example` to `.env` and set the SQL Server connection details and
   session secret. For the web app, use a SQL-authenticated database login with
   the permissions shown above.
3. Run `npm install`, then create an account from an interactive terminal:
   `npm run create-user -- admin admin@example.com`. The command uses Windows
   Authentication; grant the Windows login the account-provisioning permissions
   above.
4. Start the app with `npm run dev`.

Export the `enquiries` table from Supabase as CSV, then import it after creating
the SQL Server schema:

```sh
npm run import:enquiries -- "C:\path\to\enquiries.csv"
```

The importer requires the standard enquiry column names, preserves IDs and
timestamps, and skips IDs that are already present.
