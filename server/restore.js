import sqlite3 from 'sqlite3';
const db = new sqlite3.Database('server/database.db');
db.run("UPDATE users SET id = 'user_admin_fotso' WHERE email = 'fotsoarole@yahoo.com'", (err) => {
  if (err) console.error(err);
  else console.log("Restored");
});
