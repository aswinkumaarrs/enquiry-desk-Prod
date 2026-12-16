# Enquiry Desk

Enquiry Desk stores app accounts and enquiry data in SQL Server. Users sign in
with administrator-created usernames and passwords. The app and its command
line tools connect to SQL Server using a dedicated SQL Server login.

## Deploy to a Synology NAS (company network)

The app container runs on the NAS, while SQL Server can remain on a Windows
computer. That computer must stay powered on and reachable from the NAS.

1. On the Windows computer, install SQL Server Express or Developer. In SQL
   Server Configuration Manager, enable TCP/IP for the `MSSQLSERVER` instance,
   set its TCP port to `1433`, and restart the service. In SSMS, run
   `sql/setup.sql`, `sql/subcontractors.sql`, and `sql/recruitment.sql` to
   create the database and schemas.
2. Give the Windows computer a reserved LAN IP address in your router. Enable
   SQL Server and Windows Authentication mode in SSMS (Server Properties >
   Security), then restart SQL Server. Create a dedicated SQL login for the
   app, map it to `EnquiryDesk`, and grant the needed permissions:

   ```sql
   CREATE LOGIN [EnquiryDeskApp] WITH PASSWORD = 'Set-a-unique-strong-password',
     CHECK_POLICY = ON;
   GO
   USE [EnquiryDesk];
   CREATE USER [EnquiryDeskApp] FOR LOGIN [EnquiryDeskApp];
   GRANT SELECT, INSERT, UPDATE, DELETE ON dbo.enquiries TO [EnquiryDeskApp];
   GRANT EXECUTE ON OBJECT::dbo.list_subcontractors TO [EnquiryDeskApp];
   GRANT EXECUTE ON OBJECT::dbo.create_subcontractor TO [EnquiryDeskApp];
   GRANT EXECUTE ON OBJECT::dbo.list_recruitment_candidates TO [EnquiryDeskApp];
   GRANT EXECUTE ON OBJECT::dbo.create_recruitment_candidate TO [EnquiryDeskApp];
   GRANT EXECUTE ON OBJECT::dbo.update_recruitment_status TO [EnquiryDeskApp];
   GRANT SELECT, INSERT ON dbo.team_members TO [EnquiryDeskApp];
   GRANT SELECT, INSERT, UPDATE ON dbo.app_users TO [EnquiryDeskApp];
   GRANT EXECUTE ON OBJECT::dbo.is_team_member TO [EnquiryDeskApp];
   ```

   Replace the example password with a unique secret. Add a Windows Firewall
   inbound TCP rule for port `1433`, scoped to the NAS's reserved IP only. Do
   not forward SQL Server or the app ports from your internet router.

3. On the Synology DS925+, install Container Manager. Copy the project files
   (including `Dockerfile` and `docker-compose.yml`) into a project folder on
   the NAS. Copy `.env.example` to `.env` in that folder and set:
   `SQLSERVER_SERVER` to the Windows computer's reserved LAN IP (do not use
   `localhost` from the NAS container),
   `SQLSERVER_USER` and `SQLSERVER_PASSWORD` to the SQL login created above,
   and `SESSION_SECRET` to a newly generated random secret of at least 32
   characters. For deadline reminder emails, also configure `SMTP_HOST`,
   `SMTP_FROM`, and any required `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, and
   `SMTP_PASSWORD` values for your SMTP provider. Keep `.env` private; it
   contains credentials.
4. In DSM, open Container Manager > Project, create a project using that folder
   and its `docker-compose.yml`, then build and start it. The app binds to NAS
   loopback port `3000` by default, not directly to the company LAN.
5. In DSM Login Portal > Advanced > Reverse Proxy, create an HTTPS reverse
   proxy from a company-only hostname (port `443`) to `http://127.0.0.1:3000`.
   Assign a TLS certificate trusted by company devices and configure internal
   DNS to resolve that hostname to the NAS. Employees should use the HTTPS URL.
   The production session cookie requires HTTPS.
6. Create an app account for each employee who should use Enquiry Desk. On a
   Windows computer with the project dependencies installed, configure `.env`
   with the SQL login and database details, then run
   `npm run create-user -- <username> <employee-email>` in an interactive
   terminal. This creates their sign-in and approves their email for access.
   There is no public sign-up; company network access alone does not grant
   access to enquiry data.

For session-secret generation with Node.js:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Never commit `.env`; it contains the SQL Server credentials.

## Local development

1. Run `sql/setup.sql`, `sql/subcontractors.sql`, and `sql/recruitment.sql`
   against your SQL Server instance in SSMS. These scripts create the enquiry,
   subcontractor, and recruitment tables and their stored procedures. Rerun
   `sql/subcontractors.sql` after updates to subcontractor categories.
2. Copy `.env.example` to `.env` and set the SQL Server connection details and
   session secret. `SQLSERVER_SERVER=localhost` works only when SQL Server is
   running on the same machine as the app. If the app runs in Docker or SQL
   Server is on another computer, set `SQLSERVER_SERVER` to an address reachable
   from the app (for example, the database computer's LAN IP). Set
   `SQLSERVER_USER` and `SQLSERVER_PASSWORD` to a SQL Server login with the
   permissions shown above. To send deadline reminders, also configure the
   `SMTP_*` settings for your SMTP provider. Keep credentials in `.env` only;
   do not put real credentials in `.env.example`.
3. Run `npm install`, then create an account from an interactive terminal:
   `npm run create-user -- admin admin@example.com`. To reset an existing
   account's password, run `npm run reset-user-password -- admin`; it prompts
   for a new password without displaying it.
4. Start the app with `npm run dev`.

Subcontractor company profile paths are saved in SQL Server. Use a
browser-accessible HTTPS document link to preview a profile in the app; local
or shared-drive paths are retained for reference but cannot be rendered by a
browser.

Export the `enquiries` table from Supabase as CSV, then import it after creating
the SQL Server schema:

```sh
npm run import:enquiries -- "C:\path\to\enquiries.csv"
```

The importer requires the standard enquiry column names, preserves IDs and
timestamps, and skips IDs that are already present.
