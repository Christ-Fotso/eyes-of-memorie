import sqlite3 from 'sqlite3';

const db = new sqlite3.Database('server/database.db');
const id = 'test_clerk_id';
const email = 'fotsoarole@yahoo.com';
const username = 'test';
const name = 'test';

db.get('SELECT * FROM users WHERE id = ?', [id], (err, user) => {
  if (!user && email) {
    db.get('SELECT * FROM users WHERE email = ?', [email], (err, foundUser) => {
      if (foundUser) {
        db.run('UPDATE users SET id = ? WHERE email = ?', [id, email], function(err) {
            console.log("Updated id:", err);
            db.get('SELECT id, username, email, name, role FROM users WHERE id = ?', [id], (err, u) => {
                console.log("Final user:", u);
            });
        });
      } else {
        console.log("Not found by email");
      }
    });
  }
});
