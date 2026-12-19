// scripts/setupDatabase.js
// Runs the .sql files in /database from the command line (an alternative to SSMS).
//   yarn setup-db   -> runs schema.sql (creates database + tables)
//   yarn seed       -> runs schema.sql and then sample_data.sql
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const sql = require('mssql');
const { config } = require('../db');

// Split a script on lines that only contain GO (SSMS batch separator)
function splitBatches(text) {
  return text.split(/^\s*GO\s*$/gim).map((b) => b.trim()).filter(Boolean);
}

async function runFile(pool, fileName) {
  const text = fs.readFileSync(path.join(__dirname, '..', '..', 'database', fileName), 'utf8');
  for (const batch of splitBatches(text)) {
    await pool.request().batch(batch);
  }
  console.log('Finished:', fileName);
}

async function main() {
  // Connect to "master" first because the DeadlineX database may not exist yet.
  // max:1 = a single connection, so "USE DeadlineX" stays active for the next batches.
  const pool = await new sql.ConnectionPool({ ...config, database: 'master', pool: { max: 1, min: 1 } }).connect();
  try {
    await runFile(pool, 'schema.sql');
    if (process.argv.includes('--sample')) await runFile(pool, 'sample_data.sql');
    console.log('Done. Open SSMS -> Databases -> DeadlineX -> Tables to see the tables.');
  } finally {
    await pool.close();
  }
}

main().catch((err) => {
  console.error('Setup failed:', err.message);
  process.exit(1);
});
