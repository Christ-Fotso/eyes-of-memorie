const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

open({filename:'server/database.db', driver:sqlite3.Database}).then(async db => {
  try {
    await db.run('PRAGMA foreign_keys = ON');
    
    const plans = await db.all('SELECT id, name FROM plans');
    
    for (let plan of plans) {
      let newName = plan.name
        .replace(/⭐/g, '')
        .replace(/🚀/g, '')
        .replace(/📦/g, '')
        .trim();
        
      if (newName !== plan.name) {
        await db.run('UPDATE plans SET name = ? WHERE id = ?', newName, plan.id);
        console.log(`Updated plan ${plan.id}: "${plan.name}" -> "${newName}"`);
      }
    }
    
    console.log('CLEANUP SUCCESS');
  } catch(e) {
    console.error('CLEANUP ERROR', e);
  }
});
