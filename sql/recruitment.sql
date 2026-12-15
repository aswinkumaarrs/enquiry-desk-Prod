USE [EnquiryDesk];
GO

IF OBJECT_ID(N'dbo.recruitment_candidates', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.recruitment_candidates (
    id uniqueidentifier NOT NULL CONSTRAINT DF_recruitment_candidates_id DEFAULT NEWSEQUENTIALID(),
    name nvarchar(200) NOT NULL,
    occupation varchar(32) NOT NULL,
    shortlisted varchar(3) NOT NULL CONSTRAINT DF_recruitment_candidates_shortlisted DEFAULT 'no',
    offer_letter varchar(12) NOT NULL CONSTRAINT DF_recruitment_candidates_offer_letter DEFAULT 'waiting',
    medical_report varchar(12) NOT NULL CONSTRAINT DF_recruitment_candidates_medical_report DEFAULT 'not_yet',
    visa varchar(12) NOT NULL CONSTRAINT DF_recruitment_candidates_visa DEFAULT 'not_applied',
    created_by uniqueidentifier NOT NULL,
    created_at datetime2(3) NOT NULL CONSTRAINT DF_recruitment_candidates_created_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT PK_recruitment_candidates PRIMARY KEY (id),
    CONSTRAINT FK_recruitment_candidates_created_by FOREIGN KEY (created_by)
      REFERENCES dbo.app_users(id),
    CONSTRAINT CK_recruitment_candidates_occupation CHECK (
      occupation IN (
        'helper',
        'polisher',
        'finishing_foreman',
        'civil_engineer',
        'site_supervisor',
        'ac_technician',
        'electrician'
      )
    ),
    CONSTRAINT CK_recruitment_candidates_shortlisted CHECK (shortlisted IN ('yes', 'no')),
    CONSTRAINT CK_recruitment_candidates_offer_letter CHECK (
      offer_letter IN ('waiting', 'accepted', 'rejected')
    ),
    CONSTRAINT CK_recruitment_candidates_medical_report CHECK (
      medical_report IN ('received', 'not_yet')
    ),
    CONSTRAINT CK_recruitment_candidates_visa CHECK (
      visa IN ('applied', 'not_applied', 'waiting')
    )
  );

  CREATE INDEX IX_recruitment_candidates_name
    ON dbo.recruitment_candidates(name);
END
GO

CREATE OR ALTER PROCEDURE dbo.list_recruitment_candidates
AS
BEGIN
  SET NOCOUNT ON;

  SELECT
    id,
    name,
    occupation,
    shortlisted,
    offer_letter,
    medical_report,
    visa,
    CONVERT(varchar(33), created_at, 126) + 'Z' AS created_at
  FROM dbo.recruitment_candidates
  ORDER BY created_at DESC, name;
END
GO

CREATE OR ALTER PROCEDURE dbo.create_recruitment_candidate
  @name nvarchar(200),
  @occupation varchar(32),
  @created_by uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;

  INSERT INTO dbo.recruitment_candidates (name, occupation, created_by)
  OUTPUT inserted.id
  VALUES (LTRIM(RTRIM(@name)), @occupation, @created_by);
END
GO

CREATE OR ALTER PROCEDURE dbo.update_recruitment_status
  @id uniqueidentifier,
  @field varchar(20),
  @value varchar(20)
AS
BEGIN
  SET NOCOUNT ON;

  DECLARE @updated int = 0;

  IF @field = 'occupation' AND @value IN (
    'helper',
    'polisher',
    'finishing_foreman',
    'civil_engineer',
    'site_supervisor',
    'ac_technician',
    'electrician'
  )
  BEGIN
    UPDATE dbo.recruitment_candidates SET occupation = @value WHERE id = @id;
    SET @updated = @@ROWCOUNT;
  END
  ELSE IF @field = 'shortlisted' AND @value IN ('yes', 'no')
  BEGIN
    UPDATE dbo.recruitment_candidates SET shortlisted = @value WHERE id = @id;
    SET @updated = @@ROWCOUNT;
  END
  ELSE IF @field = 'offer_letter' AND @value IN ('waiting', 'accepted', 'rejected')
  BEGIN
    UPDATE dbo.recruitment_candidates SET offer_letter = @value WHERE id = @id;
    SET @updated = @@ROWCOUNT;
  END
  ELSE IF @field = 'medical_report' AND @value IN ('received', 'not_yet')
  BEGIN
    UPDATE dbo.recruitment_candidates SET medical_report = @value WHERE id = @id;
    SET @updated = @@ROWCOUNT;
  END
  ELSE IF @field = 'visa' AND @value IN ('applied', 'not_applied', 'waiting')
  BEGIN
    UPDATE dbo.recruitment_candidates SET visa = @value WHERE id = @id;
    SET @updated = @@ROWCOUNT;
  END
  ELSE
  BEGIN
    THROW 50001, 'Invalid recruitment field or value.', 1;
  END

  IF @updated = 0
    THROW 50002, 'Recruitment candidate not found.', 1;

  SELECT @id AS id;
END
GO
