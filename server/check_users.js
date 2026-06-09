import sqlite3 from 'sqlite3';

const db = new sqlite3.Database('server/database.db');
db.all("SELECT id, email, role FROM users;", (err, rows) => {
  if (err) console.error(err);
  else console.log(rows);
});
