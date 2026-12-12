IF DB_ID(N'EnquiryDesk') IS NULL
BEGIN
  CREATE DATABASE [EnquiryDesk];
END
GO

USE [EnquiryDesk];
GO

IF OBJECT_ID(N'dbo.team_members', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.team_members (
    email nvarchar(320) NOT NULL PRIMARY KEY,
    created_at datetime2(3) NOT NULL CONSTRAINT DF_team_members_created_at DEFAULT SYSUTCDATETIME()
  );
END
GO

IF OBJECT_ID(N'dbo.app_users', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.app_users (
    id uniqueidentifier NOT NULL CONSTRAINT DF_app_users_id DEFAULT NEWSEQUENTIALID(),
    username nvarchar(64) NOT NULL,
    email nvarchar(320) NOT NULL,
    password_salt varbinary(16) NOT NULL,
    password_hash varbinary(64) NOT NULL,
    is_active bit NOT NULL CONSTRAINT DF_app_users_is_active DEFAULT 1,
    created_at datetime2(3) NOT NULL CONSTRAINT DF_app_users_created_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_app_users PRIMARY KEY (id),
    CONSTRAINT UQ_app_users_username UNIQUE (username),
    CONSTRAINT UQ_app_users_email UNIQUE (email)
  );
END
GO

CREATE OR ALTER FUNCTION dbo.is_team_member(@email nvarchar(320))
RETURNS bit
AS
BEGIN
  DECLARE @is_member bit = 0;
  IF EXISTS (
    SELECT 1
    FROM dbo.team_members
    WHERE LOWER(email) = LOWER(LTRIM(RTRIM(@email)))
  )
    SET @is_member = 1;
  RETURN @is_member;
END
GO

IF OBJECT_ID(N'dbo.enquiries', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.enquiries (
    id uniqueidentifier NOT NULL CONSTRAINT DF_enquiries_id DEFAULT NEWSEQUENTIALID(),
    reference nvarchar(64) NOT NULL,
    received_on date NOT NULL,
    deadline datetime2(0) NOT NULL,
    status varchar(20) NOT NULL CONSTRAINT DF_enquiries_status DEFAULT 'new',
    client_company nvarchar(200) NOT NULL,
    contact_name nvarchar(200) NULL,
    contact_email nvarchar(320) NULL,
    contact_phone nvarchar(100) NULL,
    client_location nvarchar(300) NULL,
    project_title nvarchar(300) NOT NULL,
    project_scope nvarchar(max) NULL,
    notes nvarchar(max) NULL,
    document_path nvarchar(1000) NULL,
    created_by nvarchar(255) NULL,
    created_by_email nvarchar(320) NULL,
    created_at datetime2(3) NOT NULL CONSTRAINT DF_enquiries_created_at DEFAULT SYSUTCDATETIME(),
    updated_at datetime2(3) NOT NULL CONSTRAINT DF_enquiries_updated_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_enquiries PRIMARY KEY (id)
  );

  CREATE INDEX IX_enquiries_deadline ON dbo.enquiries(deadline);
END
GO

IF OBJECT_ID(N'dbo.CK_enquiries_status', N'C') IS NOT NULL
  ALTER TABLE dbo.enquiries DROP CONSTRAINT CK_enquiries_status;

ALTER TABLE dbo.enquiries
  ADD CONSTRAINT CK_enquiries_status CHECK (
    status IN ('new', 'in_progress', 'quoted', 'won', 'lost', 'on_hold', 'rejected')
  );
GO
