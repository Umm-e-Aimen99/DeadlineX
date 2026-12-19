/* =====================================================================
   DeadlineX - SAMPLE DATA (optional, for demo/testing)
   Creates ONE demo student with subjects, tasks and notes.
     Login email : demo@deadlinex.com
     Password    : Demo@1234
   Dates are relative to "now", so the dashboard always looks alive.
   Safe to run again: it does nothing if the demo user already exists.
   Run schema.sql first!
   ===================================================================== */
USE DeadlineX;
GO

IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE Email = 'demo@deadlinex.com')
BEGIN
    DECLARE @u INT, @dbms INT, @web INT, @ds INT, @tw INT;
    DECLARE @today DATETIME2(0) = CAST(CAST(GETDATE() AS DATE) AS DATETIME2(0));

    /* ---- Demo user (password hash is bcrypt of Demo@1234) ---- */
    INSERT INTO dbo.Users (FullName, Email, PasswordHash, University, DegreeProgram, Semester)
    VALUES ('Demo Student', 'demo@deadlinex.com',
            '$2b$10$GYHF7ngK3cd76JgHcOKzDO3l2vbckaEGmIDzqH29UkK.SpKwlKqHS',
            'Sample University', 'BS Computer Science', 5);
    SET @u = SCOPE_IDENTITY();

    INSERT INTO dbo.NotificationPreferences (UserID) VALUES (@u);

    /* ---- Subjects ---- */
    INSERT INTO dbo.Subjects (UserID, SubjectName, SubjectCode, Semester, TeacherName, Description)
    VALUES (@u, 'Database Management Systems', 'CS-301', 5, 'Dr. Ahmed', 'ER models, SQL, normalization');
    SET @dbms = SCOPE_IDENTITY();
    INSERT INTO dbo.Subjects (UserID, SubjectName, SubjectCode, Semester, TeacherName, Description)
    VALUES (@u, 'Web Engineering', 'CS-315', 5, 'Ms. Sara', 'React, Node.js and REST APIs');
    SET @web = SCOPE_IDENTITY();
    INSERT INTO dbo.Subjects (UserID, SubjectName, SubjectCode, Semester, TeacherName, Description)
    VALUES (@u, 'Data Structures', 'CS-210', 5, 'Mr. Bilal', 'Lists, trees, graphs');
    SET @ds = SCOPE_IDENTITY();
    INSERT INTO dbo.Subjects (UserID, SubjectName, SubjectCode, Semester, TeacherName, Description)
    VALUES (@u, 'Technical Writing', 'HU-205', 5, NULL, 'Reports and presentations');
    SET @tw = SCOPE_IDENTITY();

    /* ---- Tasks: columns = User, Subject, Name, Topic, Type, Difficulty, Deadline, Est, Actual, Status, Progress, CompletedAt ---- */
    -- Completed on time
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent, CompletedAt)
    VALUES (@u, @dbms, 'ER Diagram Assignment', 'ER modelling', 'Assignment', 'Medium', DATEADD(DAY, -5, GETDATE()), 3, 4, 'Completed', 100, DATEADD(DAY, -6, GETDATE()));
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent, CompletedAt)
    VALUES (@u, @dbms, 'SQL Quiz 1', 'SELECT and JOIN', 'Quiz', 'Easy', DATEADD(DAY, -3, GETDATE()), 1, 1, 'Completed', 100, DATEADD(DAY, -5, GETDATE()));
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent, CompletedAt)
    VALUES (@u, @ds, 'Sorting Presentation', 'Sorting algorithms', 'Presentation', 'Medium', DATEADD(DAY, -2, GETDATE()), 2, 2, 'Completed', 100, DATEADD(DAY, -3, GETDATE()));
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent, CompletedAt)
    VALUES (@u, @web, 'HTML and CSS Assignment', 'Flexbox', 'Assignment', 'Easy', DATEADD(DAY, -15, GETDATE()), 2, 1.5, 'Completed', 100, DATEADD(DAY, -16, GETDATE()));
    -- Completed LATE (completed after the deadline)
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent, CompletedAt)
    VALUES (@u, @dbms, 'SQL Lab 2', 'Joins and subqueries', 'Lab', 'Medium', DATEADD(DAY, -3, GETDATE()), 2, 3.5, 'Completed', 100, DATEADD(DAY, -1, GETDATE()));
    -- In progress / not started
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, Description, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent)
    VALUES (@u, @web, 'React Project', 'Student productivity app', 'Project', 'Build the frontend and connect it to the API.', 'Hard', DATEADD(DAY, 6, GETDATE()), 20, 8, 'In Progress', 60);
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent)
    VALUES (@u, @ds, 'Midterm Exam', 'Trees and graphs', 'Exam', 'Hard', DATEADD(DAY, 3, GETDATE()), 10, 4, 'In Progress', 40);
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent)
    VALUES (@u, @web, 'JavaScript Quiz 2', 'Promises and async', 'Quiz', 'Easy', DATEADD(DAY, 1, GETDATE()), 1, 0, 'Not Started', 0);
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent)
    VALUES (@u, @dbms, 'DBMS Project Report', 'Normalization', 'Project', 'Hard', DATEADD(DAY, 10, GETDATE()), 8, 0, 'Not Started', 0);
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent)
    VALUES (@u, @tw, 'Report Presentation', 'Formal reports', 'Presentation', 'Medium', DATEADD(DAY, 2, GETDATE()), 3, 0.5, 'In Progress', 25);
    -- Due today (23:00 today)
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent)
    VALUES (@u, @tw, 'Weekly Reflection', 'Writing practice', 'Assignment', 'Easy', DATEADD(HOUR, 23, @today), 1, 0, 'Not Started', 0);
    -- Overdue (past deadline, not completed)
    INSERT INTO dbo.Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, DifficultyLevel, Deadline, EstimatedHours, ActualHours, Status, ProgressPercent)
    VALUES (@u, @ds, 'Linked List Lab', 'Singly linked list', 'Lab', 'Medium', DATEADD(DAY, -2, GETDATE()), 2, 0, 'Not Started', 0);

    /* ---- Notes ---- */
    INSERT INTO dbo.Notes (UserID, SubjectID, Title, Content, Tags, IsFavorite)
    VALUES (@u, @dbms, 'Normalization summary',
            '# Normalization' + CHAR(10) + '- **1NF**: no repeating groups' + CHAR(10) + '- **2NF**: no partial dependency' + CHAR(10) + '- **3NF**: no transitive dependency',
            'exam,dbms', 1);
    INSERT INTO dbo.Notes (UserID, SubjectID, Title, Content, Tags, IsFavorite)
    VALUES (@u, @web, 'React hooks cheat sheet',
            '## Hooks' + CHAR(10) + '1. useState keeps values' + CHAR(10) + '2. useEffect runs side effects' + CHAR(10) + 'Remember: *hooks must be called at the top level.*',
            'react,web', 0);
    INSERT INTO dbo.Notes (UserID, Title, Content, Tags, IsFavorite)
    VALUES (@u, 'Study plan', '# This week' + CHAR(10) + '- Revise trees' + CHAR(10) + '- Finish React project', 'plan', 0);

    /* ---- Announcements (no email involved, so EmailStatus = NotApplicable) ---- */
    INSERT INTO dbo.Messages (UserID, Subject, MessageBody, MessageType)
    VALUES (@u, 'Welcome to DeadlineX!', 'Add your subjects, then your tasks. DeadlineX will email you before deadlines. Plan, Track, Achieve!', 'Announcement');
    INSERT INTO dbo.Messages (UserID, Subject, MessageBody, MessageType)
    VALUES (@u, 'Tip: set up email reminders', 'Open Settings, check your notification preferences and press "Send test email".', 'Announcement');

    PRINT 'Sample data inserted. Login: demo@deadlinex.com / Demo@1234';
END
ELSE
    PRINT 'Demo user already exists - nothing inserted.';
GO

/* ---- Demo ADMIN (opens the Admin page). Same password: Demo@1234 ---- */
IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE Email = 'admin@deadlinex.com')
BEGIN
    INSERT INTO dbo.Users (FullName, Email, PasswordHash, University, DegreeProgram, Semester, Role, PlanID)
    VALUES ('Admin User', 'admin@deadlinex.com',
            '$2b$10$GYHF7ngK3cd76JgHcOKzDO3l2vbckaEGmIDzqH29UkK.SpKwlKqHS',
            'Sample University', 'Administration', 1, 'Admin', 2);
    INSERT INTO dbo.NotificationPreferences (UserID) VALUES (SCOPE_IDENTITY());
END
GO
