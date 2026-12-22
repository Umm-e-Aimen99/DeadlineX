// middleware/security.js - small reusable security checks (used in server.js and the route files).
const { validationResult } = require('express-validator');
const { query } = require('../db');

// ---------------------------------------------------------------------------
// 1. blockOperators: rejects "operator injection" such as {"email": {"$ne": null}}.
//    Every value a client sends must be a plain value (text, number, true/false)
//    or a list of plain values. Nested objects and keys that start with "$" get HTTP 400.
//    (This is the same idea as express-mongo-sanitize, written for our SQL Server project.)
// ---------------------------------------------------------------------------
const isPlain = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v);

function isBadValue(value) {
  if (isPlain(value)) return false;
  if (Array.isArray(value)) return value.length > 500 || value.some((x) => !isPlain(x));
  return true; // an object inside the request: not allowed
}

function hasBadKey(key) {
  return key.startsWith('$') || key.includes('[$') || key === '__proto__' || key === 'constructor';
}

function blockOperators(req, res, next) {
  for (const part of [req.body, req.query, req.params]) {
    if (!part || typeof part !== 'object') continue;
    for (const key of Object.keys(part)) {
      if (hasBadKey(key) || isBadValue(part[key])) {
        return res.status(400).json({ message: 'Invalid request data.' });
      }
    }
  }
  next();
}

// ---------------------------------------------------------------------------
// 2. handleValidation: use after express-validator rules. First problem -> HTTP 400.
// ---------------------------------------------------------------------------
function handleValidation(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) return res.status(400).json({ message: result.array()[0].msg });
  next();
}

// ---------------------------------------------------------------------------
// 3. ownerParam: IDOR defence. Put it on a router with  router.param('id', ownerParam('Tasks', 'TaskID'))
//    - id is not a positive whole number          -> 400
//    - no such row                                 -> 404
//    - the row belongs to ANOTHER student          -> 403
//    The table and column names come only from this fixed list, never from the user.
// ---------------------------------------------------------------------------
const OWNED = {
  Tasks: 'TaskID',
  Subjects: 'SubjectID',
  Notes: 'NoteID',
  Messages: 'MessageID',
};

function ownerParam(table) {
  const idColumn = OWNED[table];
  if (!idColumn) throw new Error('ownerParam: unknown table ' + table);
  return async (req, res, next, value) => {
    if (!/^[1-9]\d{0,9}$/.test(String(value)) || Number(value) > 2147483647) {
      return res.status(400).json({ message: 'Invalid id.' });
    }
    const found = await query(`SELECT UserID FROM ${table} WHERE ${idColumn} = @id`, { id: Number(value) });
    if (found.recordset.length === 0) return res.status(404).json({ message: 'Not found.' });
    if (found.recordset[0].UserID !== req.userId) {
      return res.status(403).json({ message: 'Forbidden: this record belongs to another user.' });
    }
    next();
  };
}

// For ids that need no ownership check (for example the admin changing a user's plan)
function idParam(req, res, next, value) {
  if (!/^[1-9]\d{0,9}$/.test(String(value)) || Number(value) > 2147483647) {
    return res.status(400).json({ message: 'Invalid id.' });
  }
  next();
}

module.exports = { blockOperators, handleValidation, ownerParam, idParam };
