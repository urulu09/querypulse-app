// Pure SQL-checking logic, shared by the browser app and the Node test script.
import { SCHEMAS } from './data/schemas.js';

/** Fresh in-memory database for a schema. */
export function freshDb(SQL, schemaId) {
  const db = new SQL.Database();
  db.exec(SCHEMAS[schemaId]);
  return db;
}

/** Run SQL and return the last result set as { columns, values }. */
export function runQuery(SQL, schemaId, sql) {
  const db = freshDb(SQL, schemaId);
  try {
    const results = db.exec(sql);
    if (!results.length) return { columns: [], values: [] };
    return results[results.length - 1];
  } finally {
    db.close();
  }
}

function norm(v) {
  if (v === null || v === undefined) return '∅';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
  if (typeof v === 'bigint') return v.toString();
  return String(v).trim();
}

const rowKey = (row) => JSON.stringify(row.map(norm));

/**
 * Compare a user's result with the expected one.
 * Returns { ok: true } or { ok: false, reason, params }.
 */
export function compareResults(actual, expected, ordered = false) {
  const ac = actual.columns.length;
  const ec = expected.columns.length;
  if (ac === 0) return { ok: false, reason: 'noResult', params: {} };
  if (ac !== ec) return { ok: false, reason: 'columns', params: { expected: ec, got: ac } };
  if (actual.values.length !== expected.values.length) {
    return { ok: false, reason: 'rows', params: { expected: expected.values.length, got: actual.values.length } };
  }
  const a = actual.values.map(rowKey);
  const e = expected.values.map(rowKey);
  if (ordered) {
    const same = a.every((k, i) => k === e[i]);
    if (same) return { ok: true };
    const sa = [...a].sort().join('|');
    const se = [...e].sort().join('|');
    return { ok: false, reason: sa === se ? 'order' : 'values', params: {} };
  }
  const sa = [...a].sort();
  const se = [...e].sort();
  return sa.every((k, i) => k === se[i]) ? { ok: true } : { ok: false, reason: 'values', params: {} };
}

/** Run the user's SQL and the reference solution, then compare. */
export function checkChallenge(SQL, challenge, userSql) {
  const actual = runQuery(SQL, challenge.schema, userSql);
  const expected = runQuery(SQL, challenge.schema, challenge.solution);
  return { actual, expected, verdict: compareResults(actual, expected, challenge.ordered) };
}

/** Table names + columns + a few rows, for the schema viewer. */
export function describeSchema(SQL, schemaId) {
  const db = freshDb(SQL, schemaId);
  try {
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid")[0].values.map((r) => r[0]);
    return tables.map((t) => {
      const cols = db.exec(`PRAGMA table_info(${t})`)[0].values.map((r) => ({ name: r[1], type: r[2] }));
      const sample = db.exec(`SELECT * FROM ${t}`)[0];
      return { name: t, cols, sample };
    });
  } finally {
    db.close();
  }
}
