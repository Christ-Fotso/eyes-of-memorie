const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

open({filename:'server/database.db', driver:sqlite3.Database}).then(async db => {
  try {
    await db.run('PRAGMA foreign_keys = ON');
    await db.run("UPDATE users SET role = 'admin' WHERE id = 'user_3EsqV4y0XPhXRuCHHIHHQ768trR'");
    console.log('UPDATE SUCCESS');
  } catch(e) {
    console.error('UPDATE ERROR', e);
  }
});
