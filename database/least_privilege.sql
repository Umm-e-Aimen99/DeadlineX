/* =====================================================================
   least_privilege.sql  -  Part 3 of the security lab: LEAST-PRIVILEGE DATABASE USER
   Run in SSMS while connected as an administrator (Windows Authentication).
   The web app then logs in as 'deadlinex_app', which can ONLY read and write
   the DeadlineX database: no sysadmin, no creating/dropping tables, no other databases.
   1. Change the password below (keep it out of GitHub!)  2. Press F5.
   ===================================================================== */
USE master;
GO
IF NOT EXISTS (SELECT 1 FROM sys.sql_logins WHERE name = 'deadlinex_app')
    CREATE LOGIN deadlinex_app WITH PASSWORD = 'Change_This_Str0ng_Pass#2026', CHECK_POLICY = OFF;
GO

USE DeadlineX;
GO
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'deadlinex_app')
    CREATE USER deadlinex_app FOR LOGIN deadlinex_app;
GO
-- readWrite on THIS database only
ALTER ROLE db_datareader ADD MEMBER deadlinex_app;
ALTER ROLE db_datawriter ADD MEMBER deadlinex_app;
-- (no db_owner, no db_ddladmin, no server roles)
GO

/* Remove the powerful rights from the old login used during setup (skip if you never created it) */
USE master;
GO
IF EXISTS (SELECT 1 FROM sys.server_principals WHERE name = 'deadlinex_user')
   AND IS_SRVROLEMEMBER('sysadmin', 'deadlinex_user') = 1
    ALTER SERVER ROLE sysadmin DROP MEMBER deadlinex_user;
GO

/* ---------- PROOF for the viva: run these and show the result ---------- */
USE DeadlineX;
GO
SELECT IS_SRVROLEMEMBER('sysadmin', 'deadlinex_app') AS IsSysadmin_ShouldBe_0;
SELECT dp.name AS UserName, r.name AS DatabaseRole
FROM sys.database_role_members m
JOIN sys.database_principals r  ON r.principal_id  = m.role_principal_id
JOIN sys.database_principals dp ON dp.principal_id = m.member_principal_id
WHERE dp.name = 'deadlinex_app';

-- This must FAIL with "permission denied" (the app user cannot change the structure):
EXECUTE AS USER = 'deadlinex_app';
-- DROP TABLE dbo.Tasks;   -- <- remove the leading -- to show the denial, then run REVERT;
REVERT;
GO
