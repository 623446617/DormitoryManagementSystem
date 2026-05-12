const Database = require('better-sqlite3');
const path = require('path');

const dbPath = process.env.NODE_ENV === 'production' 
  ? '/app/db/dormitory.db'
  : path.join(__dirname, '../../db/dormitory.db');

const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

module.exports = db;
