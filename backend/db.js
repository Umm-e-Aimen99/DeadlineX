// db.js - the ONE place where we connect to Microsoft SQL Server.
const sql = require('mssql');
require('dotenv').config();

const config = {
  server: process.env.DB_SERVER || 'localhost',
  port: Number(process.env.DB_PORT) || 1433,
  database: process.env.DB_NAME || 'DeadlineX',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_CERT !== 'false',
    useUTC: false, // dates are treated as local time (same as SQL Server on your laptop)
  },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 }, // connection pool = reuse connections
};

// Named instance (e.g. localhost\SQLEXPRESS): use instanceName instead of the port
if (process.env.DB_INSTANCE) {
  config.options.instanceName = process.env.DB_INSTANCE;
  delete config.port;
}

let poolPromise = null;

// Connect once, then reuse the same pool for every query
function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config)
      .connect()
      .then((pool) => {
        console.log('Connected to SQL Server database:', config.database);
        return pool;
      })
      .catch((err) => {
        poolPromise = null; // allow retry on the next request
        throw err;
      });
  }
  return poolPromise;
}

/*
  query(sqlText, params)
  - sqlText : the SQL with @placeholders, e.g. 'SELECT * FROM Users WHERE UserID = @id'
  - params  : an object, e.g. { id: 5 }
  Values are sent as PARAMETERS (never glued into the text), which prevents SQL injection.
*/
async function query(sqlText, params = {}) {
  const pool = await getPool();
  const request = pool.request();
  for (const name of Object.keys(params)) {
    request.input(name, params[name]);
  }
  return request.query(sqlText);
}

module.exports = { sql, config, getPool, query };
