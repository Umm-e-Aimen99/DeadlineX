// Run:  node diagnose.js   (inside the backend folder). Tells you exactly what is wrong.
require('dotenv').config();
const sql = require('mssql');
const { config } = require('./db');

(async () => {
  console.log('Using DB_USER =', process.env.DB_USER, '| DB_SERVER =', config.server, '| DB_INSTANCE =', process.env.DB_INSTANCE || '(none)', '| DB_NAME =', config.database);
  let pool;
  try {
    pool = await new sql.ConnectionPool(config).connect();
    console.log('1. Connection to SQL Server: OK');
  } catch (e) {
    console.log('1. Connection FAILED:', e.message);
    if (/Login failed/i.test(e.message)) console.log('   -> wrong DB_USER / DB_PASSWORD in backend\\.env, or the SQL login does not exist.');
    if (/ECONNREFUSED|Failed to connect|timeout/i.test(e.message)) console.log('   -> SQL Server not reachable: set DB_INSTANCE=SQLEXPRESS (or enable TCP/IP port 1433) and start the SQL Server service.');
    if (/Cannot open database/i.test(e.message)) console.log('   -> database DeadlineX is missing or this login cannot open it.');
    return process.exit(1);
  }
  const q = async (t) => (await pool.request().query(t)).recordset;
  const need = ['Users','Plans','GoogleConnections','Tasks','Subjects','Messages','NotificationPreferences'];
  const have = (await q('SELECT name FROM sys.tables')).map((r) => r.name);
  need.forEach((t) => console.log('2. Table', t, have.includes(t) ? 'OK' : 'MISSING -> run database/schema.sql'));
  for (const [t, c] of [['Users','Role'],['Users','PlanID'],['Tasks','Source'],['Tasks','ExternalID'],['Subjects','Source']]) {
    const r = await q(`SELECT COL_LENGTH('dbo.${t}','${c}') AS L`);
    console.log('3. Column', t + '.' + c, r[0].L ? 'OK' : 'MISSING -> run database/schema.sql');
  }
  try { console.log('4. Plans rows:', (await q('SELECT COUNT(*) AS N FROM Plans'))[0].N, '(should be 3)'); } catch (e) {}
  try { console.log('5. Users:', (await q('SELECT UserID, Email, Role, PlanID FROM Users')).map((u) => `${u.Email}(${u.Role})`).join(', ')); } catch (e) { console.log('5. Users read failed:', e.message); }
  console.log('6. JWT_SECRET', process.env.JWT_SECRET ? 'set' : 'MISSING in .env');
  await pool.close();
})();