USE [EnquiryDesk];
GO

IF OBJECT_ID(N'dbo.subcontractors', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.subcontractors (
    id uniqueidentifier NOT NULL CONSTRAINT DF_subcontractors_id DEFAULT NEWSEQUENTIALID(),
    category varchar(24) NOT NULL,
    company_name nvarchar(200) NOT NULL,
    contact_name nvarchar(200) NULL,
    contact_email nvarchar(320) NULL,
    contact_phone nvarchar(100) NULL,
    location nvarchar(300) NULL,
    notes nvarchar(2000) NULL,
    company_profile_path nvarchar(1000) NULL,
    created_by uniqueidentifier NOT NULL,
    created_at datetime2(3) NOT NULL CONSTRAINT DF_subcontractors_created_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_subcontractors PRIMARY KEY (id),
    CONSTRAINT FK_subcontractors_created_by FOREIGN KEY (created_by) REFERENCES dbo.app_users(id)
  );

  CREATE INDEX IX_subcontractors_category_company
    ON dbo.subcontractors(category, company_name);
END
GO

IF OBJECT_ID(N'dbo.CK_subcontractors_category', N'C') IS NOT NULL
  ALTER TABLE dbo.subcontractors DROP CONSTRAINT CK_subcontractors_category;

ALTER TABLE dbo.subcontractors
  ADD CONSTRAINT CK_subcontractors_category CHECK (
    category IN (
      'furniture',
      'doors',
      'gypsum',
      'glass',
      'floor_polishing',
      'lighting',
      'others'
    )
  );
GO

CREATE OR ALTER PROCEDURE dbo.list_subcontractors
AS
BEGIN
  SET NOCOUNT ON;

  SELECT
    id,
    category,
    company_name,
    contact_name,
    contact_email,
    contact_phone,
    location,
    notes,
    company_profile_path,
    CONVERT(varchar(33), created_at, 126) + 'Z' AS created_at
  FROM dbo.subcontractors
  ORDER BY category, company_name;
END
GO

CREATE OR ALTER PROCEDURE dbo.create_subcontractor
  @category varchar(24),
  @company_name nvarchar(200),
  @created_by uniqueidentifier,
  @contact_name nvarchar(200) = NULL,
  @contact_email nvarchar(320) = NULL,
  @contact_phone nvarchar(100) = NULL,
  @location nvarchar(300) = NULL,
  @notes nvarchar(2000) = NULL,
  @company_profile_path nvarchar(1000) = NULL
AS
BEGIN
  SET NOCOUNT ON;

  INSERT INTO dbo.subcontractors (
    category,
    company_name,
    contact_name,
    contact_email,
    contact_phone,
    location,
    notes,
    company_profile_path,
    created_by
  )
  OUTPUT inserted.id
  VALUES (
    @category,
    LTRIM(RTRIM(@company_name)),
    NULLIF(LTRIM(RTRIM(@contact_name)), N''),
    NULLIF(LTRIM(RTRIM(@contact_email)), N''),
    NULLIF(LTRIM(RTRIM(@contact_phone)), N''),
    NULLIF(LTRIM(RTRIM(@location)), N''),
    NULLIF(LTRIM(RTRIM(@notes)), N''),
    NULLIF(LTRIM(RTRIM(@company_profile_path)), N''),
    @created_by
  );
END
GO
