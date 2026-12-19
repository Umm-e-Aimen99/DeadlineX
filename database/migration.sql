/* =====================================================================
   DeadlineX - SAFE MIGRATION
   Use this ONLY if you already have an older DeadlineX database with data.
   Order:  1) run this file   2) run schema.sql (creates any missing tables)
   Nothing is dropped or deleted. Every change checks first, so it is safe to re-run.
   ===================================================================== */

IF DB_ID('DeadlineX') IS NULL
BEGIN
    PRINT 'Database DeadlineX does not exist - run schema.sql instead.';
    RETURN;
END
GO

USE DeadlineX;
GO

/* Add columns that the new version needs, only if they are missing */
IF OBJECT_ID('dbo.Subjects', 'U') IS NOT NULL AND COL_LENGTH('dbo.Subjects', 'Description') IS NULL
    ALTER TABLE dbo.Subjects ADD Description NVARCHAR(500) NULL;

IF OBJECT_ID('dbo.Tasks', 'U') IS NOT NULL AND COL_LENGTH('dbo.Tasks', 'TaskNotes') IS NULL
    ALTER TABLE dbo.Tasks ADD TaskNotes NVARCHAR(1000) NULL;

IF OBJECT_ID('dbo.Tasks', 'U') IS NOT NULL AND COL_LENGTH('dbo.Tasks', 'CompletedAt') IS NULL
    ALTER TABLE dbo.Tasks ADD CompletedAt DATETIME2(0) NULL;

IF OBJECT_ID('dbo.Notes', 'U') IS NOT NULL AND COL_LENGTH('dbo.Notes', 'Tags') IS NULL
    ALTER TABLE dbo.Notes ADD Tags NVARCHAR(200) NULL;

IF OBJECT_ID('dbo.NotificationPreferences', 'U') IS NOT NULL
   AND COL_LENGTH('dbo.NotificationPreferences', 'CompletionEmailEnabled') IS NULL
    ALTER TABLE dbo.NotificationPreferences
        ADD CompletionEmailEnabled BIT NOT NULL CONSTRAINT DF_Prefs_Completion2 DEFAULT 0;
GO

/* Old completed tasks without a CompletedAt date: use their creation date so the new CHECK rule can hold */
IF OBJECT_ID('dbo.Tasks', 'U') IS NOT NULL
    UPDATE dbo.Tasks SET CompletedAt = CreatedAt WHERE Status = 'Completed' AND CompletedAt IS NULL;
GO

PRINT 'Migration finished. Now run schema.sql: it creates Plans, GoogleConnections and the new SaaS / Classroom columns.';
GO
