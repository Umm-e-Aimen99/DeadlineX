/* =====================================================================
   DeadlineX - SQL Server schema
   Run this whole file in SSMS (New Query -> paste -> Execute / F5).
   It is SAFE to run many times: every table is created only if missing,
   nothing is ever dropped, so existing data is preserved.
   ===================================================================== */

IF DB_ID('DeadlineX') IS NULL
    CREATE DATABASE DeadlineX;
GO

USE DeadlineX;
GO

/* ---------- 0. Plans (SaaS subscription plans) ---------- */
IF OBJECT_ID('dbo.Plans', 'U') IS NULL
CREATE TABLE dbo.Plans (
    PlanID      INT IDENTITY(1,1) CONSTRAINT PK_Plans PRIMARY KEY,
    PlanName    NVARCHAR(30)  NOT NULL CONSTRAINT UQ_Plans_Name UNIQUE,
    PriceText   NVARCHAR(30)  NOT NULL,            -- only text for the pricing page (no real payment)
    MaxSubjects INT NULL,                          -- NULL = unlimited
    MaxTasks    INT NULL,
    MaxNotes    INT NULL,
    AutoSync    BIT NOT NULL CONSTRAINT DF_Plans_AutoSync DEFAULT 0,   -- Classroom background sync every 30 min
    Description NVARCHAR(200) NULL
);
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Plans)
INSERT INTO dbo.Plans (PlanName, PriceText, MaxSubjects, MaxTasks, MaxNotes, AutoSync, Description) VALUES
 ('Free',   'Rs 0 / month',   8,    40,   15,   0, 'For one student getting started. Classroom sync when you log in.'),
 ('Pro',    'Rs 499 / month', NULL, NULL, NULL, 1, 'Unlimited subjects, tasks and notes + automatic Classroom sync every 30 minutes.'),
 ('Campus', 'Rs 199 / student', NULL, NULL, NULL, 1, 'For a whole class or university. Everything in Pro.');
GO

/* ---------- 1. Users ---------- */
IF OBJECT_ID('dbo.Users', 'U') IS NULL
CREATE TABLE dbo.Users (
    UserID        INT IDENTITY(1,1) CONSTRAINT PK_Users PRIMARY KEY,
    FullName      NVARCHAR(100) NOT NULL,
    Email         NVARCHAR(150) NOT NULL CONSTRAINT UQ_Users_Email UNIQUE,
    PasswordHash  NVARCHAR(100) NOT NULL,                 -- bcrypt hash, never the real password
    University    NVARCHAR(150) NULL,
    DegreeProgram NVARCHAR(100) NULL,
    Semester      TINYINT NULL CONSTRAINT CK_Users_Semester CHECK (Semester BETWEEN 1 AND 12),
    CreatedAt     DATETIME2(0) NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSDATETIME()
);
GO

/* SaaS columns on Users (added only if missing, so old databases are upgraded safely) */
IF COL_LENGTH('dbo.Users', 'Role') IS NULL
    ALTER TABLE dbo.Users ADD Role NVARCHAR(10) NOT NULL CONSTRAINT DF_Users_Role DEFAULT 'Student';
GO
IF COL_LENGTH('dbo.Users', 'PlanID') IS NULL
    ALTER TABLE dbo.Users ADD PlanID INT NOT NULL CONSTRAINT DF_Users_Plan DEFAULT 1
        CONSTRAINT FK_Users_Plans REFERENCES dbo.Plans(PlanID);   -- 1 = Free
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Users_Role')
    ALTER TABLE dbo.Users ADD CONSTRAINT CK_Users_Role CHECK (Role IN ('Student','Admin'));
GO

/* ---------- 2. Subjects ---------- */
IF OBJECT_ID('dbo.Subjects', 'U') IS NULL
CREATE TABLE dbo.Subjects (
    SubjectID   INT IDENTITY(1,1) CONSTRAINT PK_Subjects PRIMARY KEY,
    UserID      INT NOT NULL CONSTRAINT FK_Subjects_Users REFERENCES dbo.Users(UserID),
    SubjectName NVARCHAR(100) NOT NULL,
    SubjectCode NVARCHAR(20)  NOT NULL,
    Semester    TINYINT NOT NULL CONSTRAINT CK_Subjects_Semester CHECK (Semester BETWEEN 1 AND 12),
    TeacherName NVARCHAR(100) NULL,
    Description NVARCHAR(500) NULL,
    CreatedAt   DATETIME2(0) NOT NULL CONSTRAINT DF_Subjects_CreatedAt DEFAULT SYSDATETIME(),
    CONSTRAINT UQ_Subjects_User_Code UNIQUE (UserID, SubjectCode)   -- a student cannot repeat a code
);
GO

/* ---------- 3. Tasks ---------- */
IF OBJECT_ID('dbo.Tasks', 'U') IS NULL
CREATE TABLE dbo.Tasks (
    TaskID          INT IDENTITY(1,1) CONSTRAINT PK_Tasks PRIMARY KEY,
    UserID          INT NOT NULL CONSTRAINT FK_Tasks_Users    REFERENCES dbo.Users(UserID),
    SubjectID       INT NOT NULL CONSTRAINT FK_Tasks_Subjects REFERENCES dbo.Subjects(SubjectID),
    TaskName        NVARCHAR(150) NOT NULL,
    TopicName       NVARCHAR(150) NULL,
    TaskType        NVARCHAR(20)  NOT NULL CONSTRAINT DF_Tasks_Type DEFAULT 'Assignment',
    Description     NVARCHAR(1000) NULL,
    DifficultyLevel NVARCHAR(10)  NOT NULL CONSTRAINT DF_Tasks_Diff DEFAULT 'Medium',
    Deadline        DATETIME2(0)  NOT NULL,                -- date + time together
    EstimatedHours  DECIMAL(5,2)  NOT NULL CONSTRAINT DF_Tasks_Est DEFAULT 1,
    ActualHours     DECIMAL(5,2)  NOT NULL CONSTRAINT DF_Tasks_Act DEFAULT 0,
    Status          NVARCHAR(15)  NOT NULL CONSTRAINT DF_Tasks_Status DEFAULT 'Not Started',
    ProgressPercent TINYINT       NOT NULL CONSTRAINT DF_Tasks_Prog DEFAULT 0,
    CompletedAt     DATETIME2(0)  NULL,
    TaskNotes       NVARCHAR(1000) NULL,
    CreatedAt       DATETIME2(0)  NOT NULL CONSTRAINT DF_Tasks_CreatedAt DEFAULT SYSDATETIME(),
    CONSTRAINT CK_Tasks_Type   CHECK (TaskType IN ('Assignment','Quiz','Exam','Project','Presentation','Lab','Other')),
    CONSTRAINT CK_Tasks_Diff   CHECK (DifficultyLevel IN ('Easy','Medium','Hard')),
    CONSTRAINT CK_Tasks_Status CHECK (Status IN ('Not Started','In Progress','Completed')),
    CONSTRAINT CK_Tasks_Prog   CHECK (ProgressPercent BETWEEN 0 AND 100),
    CONSTRAINT CK_Tasks_Hours  CHECK (EstimatedHours >= 0 AND ActualHours >= 0),
    -- CompletedAt must be filled only when the task is Completed
    CONSTRAINT CK_Tasks_Completed CHECK (
        (Status = 'Completed' AND CompletedAt IS NOT NULL) OR
        (Status <> 'Completed' AND CompletedAt IS NULL))
);
GO

/* Google Classroom columns: Source = where the row came from, ExternalID = Google's own id */
IF COL_LENGTH('dbo.Subjects', 'Source') IS NULL
    ALTER TABLE dbo.Subjects ADD Source NVARCHAR(20) NOT NULL CONSTRAINT DF_Subjects_Source DEFAULT 'Manual',
                                 ExternalID NVARCHAR(100) NULL;
GO
IF COL_LENGTH('dbo.Tasks', 'Source') IS NULL
    ALTER TABLE dbo.Tasks ADD Source NVARCHAR(20) NOT NULL CONSTRAINT DF_Tasks_Source DEFAULT 'Manual',
                              ExternalID NVARCHAR(100) NULL,
                              ExternalLink NVARCHAR(500) NULL;
GO

/* ---------- 4. Notes ---------- */
IF OBJECT_ID('dbo.Notes', 'U') IS NULL
CREATE TABLE dbo.Notes (
    NoteID     INT IDENTITY(1,1) CONSTRAINT PK_Notes PRIMARY KEY,
    UserID     INT NOT NULL CONSTRAINT FK_Notes_Users REFERENCES dbo.Users(UserID),
    SubjectID  INT NULL CONSTRAINT FK_Notes_Subjects REFERENCES dbo.Subjects(SubjectID),  -- optional link
    TaskID     INT NULL CONSTRAINT FK_Notes_Tasks    REFERENCES dbo.Tasks(TaskID),        -- optional link
    Title      NVARCHAR(150) NOT NULL,
    Content    NVARCHAR(MAX) NULL,                    -- simple markdown text
    Tags       NVARCHAR(200) NULL,                    -- comma separated, e.g. "exam,chapter1"
    IsFavorite BIT NOT NULL CONSTRAINT DF_Notes_Fav DEFAULT 0,
    CreatedAt  DATETIME2(0) NOT NULL CONSTRAINT DF_Notes_CreatedAt DEFAULT SYSDATETIME(),
    UpdatedAt  DATETIME2(0) NOT NULL CONSTRAINT DF_Notes_UpdatedAt DEFAULT SYSDATETIME()
);
GO

/* ---------- 5. SharedNotes (one share row per note) ---------- */
IF OBJECT_ID('dbo.SharedNotes', 'U') IS NULL
CREATE TABLE dbo.SharedNotes (
    ShareID    INT IDENTITY(1,1) CONSTRAINT PK_SharedNotes PRIMARY KEY,
    NoteID     INT NOT NULL CONSTRAINT UQ_SharedNotes_Note UNIQUE
                   CONSTRAINT FK_SharedNotes_Notes REFERENCES dbo.Notes(NoteID),
    ShareToken NVARCHAR(64) NOT NULL CONSTRAINT UQ_SharedNotes_Token UNIQUE,   -- random, hard to guess
    IsActive   BIT NOT NULL CONSTRAINT DF_SharedNotes_Active DEFAULT 1,        -- 0 = sharing disabled
    CreatedAt  DATETIME2(0) NOT NULL CONSTRAINT DF_SharedNotes_CreatedAt DEFAULT SYSDATETIME()
);
GO

/* ---------- 6. Messages (inbox + announcements) ---------- */
IF OBJECT_ID('dbo.Messages', 'U') IS NULL
CREATE TABLE dbo.Messages (
    MessageID   INT IDENTITY(1,1) CONSTRAINT PK_Messages PRIMARY KEY,
    UserID      INT NOT NULL CONSTRAINT FK_Messages_Users REFERENCES dbo.Users(UserID),
    Subject     NVARCHAR(200)  NOT NULL,
    MessageBody NVARCHAR(2000) NOT NULL,
    MessageType NVARCHAR(15)   NOT NULL,
    IsRead      BIT NOT NULL CONSTRAINT DF_Messages_Read DEFAULT 0,
    IsDeleted   BIT NOT NULL CONSTRAINT DF_Messages_Deleted DEFAULT 0,        -- soft delete
    SentAt      DATETIME2(0) NOT NULL CONSTRAINT DF_Messages_SentAt DEFAULT SYSDATETIME(),
    EmailStatus NVARCHAR(15) NOT NULL CONSTRAINT DF_Messages_EmailStatus DEFAULT 'NotApplicable',
    CONSTRAINT CK_Messages_Type   CHECK (MessageType IN ('Reminder','Overdue','Completion','Test','Announcement')),
    CONSTRAINT CK_Messages_Status CHECK (EmailStatus IN ('Sent','Failed','NotApplicable'))
);
GO

/* ---------- 7. NotificationPreferences (one row per user) ---------- */
IF OBJECT_ID('dbo.NotificationPreferences', 'U') IS NULL
CREATE TABLE dbo.NotificationPreferences (
    PreferenceID          INT IDENTITY(1,1) CONSTRAINT PK_NotificationPreferences PRIMARY KEY,
    UserID                INT NOT NULL CONSTRAINT UQ_Prefs_User UNIQUE
                              CONSTRAINT FK_Prefs_Users REFERENCES dbo.Users(UserID),
    EmailEnabled          BIT NOT NULL CONSTRAINT DF_Prefs_Email DEFAULT 1,
    Reminder24Hours       BIT NOT NULL CONSTRAINT DF_Prefs_24h DEFAULT 1,
    Reminder1Hour         BIT NOT NULL CONSTRAINT DF_Prefs_1h DEFAULT 1,
    OverdueEmailEnabled   BIT NOT NULL CONSTRAINT DF_Prefs_Overdue DEFAULT 1,
    CompletionEmailEnabled BIT NOT NULL CONSTRAINT DF_Prefs_Completion DEFAULT 0
);
GO

/* ---------- 8. EmailNotificationHistory (stops duplicate reminders) ---------- */
IF OBJECT_ID('dbo.EmailNotificationHistory', 'U') IS NULL
CREATE TABLE dbo.EmailNotificationHistory (
    NotificationID INT IDENTITY(1,1) CONSTRAINT PK_EmailHistory PRIMARY KEY,
    UserID         INT NOT NULL CONSTRAINT FK_EmailHistory_Users REFERENCES dbo.Users(UserID),
    TaskID         INT NOT NULL CONSTRAINT FK_EmailHistory_Tasks REFERENCES dbo.Tasks(TaskID),
    ReminderType   NVARCHAR(10) NOT NULL,
    SentAt         DATETIME2(0) NOT NULL CONSTRAINT DF_EmailHistory_SentAt DEFAULT SYSDATETIME(),
    DeliveryStatus NVARCHAR(10) NOT NULL,
    CONSTRAINT CK_EmailHistory_Type   CHECK (ReminderType IN ('24Hours','1Hour','Overdue')),
    CONSTRAINT CK_EmailHistory_Status CHECK (DeliveryStatus IN ('Sent','Failed'))
);
GO

/* ---------- 9. PasswordResets (used by "Forgot password") ---------- */
IF OBJECT_ID('dbo.PasswordResets', 'U') IS NULL
CREATE TABLE dbo.PasswordResets (
    ResetID   INT IDENTITY(1,1) CONSTRAINT PK_PasswordResets PRIMARY KEY,
    UserID    INT NOT NULL CONSTRAINT FK_PasswordResets_Users REFERENCES dbo.Users(UserID),
    TokenHash CHAR(64) NOT NULL CONSTRAINT UQ_PasswordResets_Token UNIQUE,   -- SHA-256 of the emailed token
    ExpiresAt DATETIME2(0) NOT NULL,
    UsedAt    DATETIME2(0) NULL
);
GO

/* ---------- 10. GoogleConnections (one row per student who linked Google Classroom) ---------- */
IF OBJECT_ID('dbo.GoogleConnections', 'U') IS NULL
CREATE TABLE dbo.GoogleConnections (
    ConnectionID    INT IDENTITY(1,1) CONSTRAINT PK_GoogleConnections PRIMARY KEY,
    UserID          INT NOT NULL CONSTRAINT UQ_GoogleConn_User UNIQUE
                        CONSTRAINT FK_GoogleConn_Users REFERENCES dbo.Users(UserID),
    GoogleEmail     NVARCHAR(150) NOT NULL,
    RefreshToken    NVARCHAR(1000) NOT NULL,       -- ENCRYPTED (AES-256), never plain text
    ConnectedAt     DATETIME2(0) NOT NULL CONSTRAINT DF_GoogleConn_Connected DEFAULT SYSDATETIME(),
    LastSyncAt      DATETIME2(0) NULL,
    LastSyncStatus  NVARCHAR(200) NULL,            -- e.g. 'OK: 3 new, 2 updated' or 'Reconnect needed'
    LastSyncAdded   INT NOT NULL CONSTRAINT DF_GoogleConn_Added DEFAULT 0
);
GO

/* ---------- Indexes (speed up the queries the app runs most) ---------- */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Subjects_User')
    CREATE INDEX IX_Subjects_User ON dbo.Subjects (UserID);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tasks_User_Deadline')
    CREATE INDEX IX_Tasks_User_Deadline ON dbo.Tasks (UserID, Deadline);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tasks_User_Status')
    CREATE INDEX IX_Tasks_User_Status ON dbo.Tasks (UserID, Status);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Tasks_Subject')
    CREATE INDEX IX_Tasks_Subject ON dbo.Tasks (SubjectID);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Notes_User_Updated')
    CREATE INDEX IX_Notes_User_Updated ON dbo.Notes (UserID, UpdatedAt DESC);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Messages_User_Sent')
    CREATE INDEX IX_Messages_User_Sent ON dbo.Messages (UserID, IsDeleted, SentAt DESC);
/* A task can have only ONE successful reminder of each type -> no duplicate emails */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_EmailHistory_Sent')
    CREATE UNIQUE INDEX UX_EmailHistory_Sent
        ON dbo.EmailNotificationHistory (TaskID, ReminderType) WHERE DeliveryStatus = 'Sent';
GO

/* One Google item can exist only ONCE per student -> sync never creates duplicates */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Tasks_External')
    CREATE UNIQUE INDEX UX_Tasks_External ON dbo.Tasks (UserID, ExternalID) WHERE ExternalID IS NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Subjects_External')
    CREATE UNIQUE INDEX UX_Subjects_External ON dbo.Subjects (UserID, ExternalID) WHERE ExternalID IS NOT NULL;
GO

PRINT 'DeadlineX schema is ready.';
GO
