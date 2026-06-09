import { initDB, getDB } from './db.js';

async function clean() {
  await initDB();
  const db = getDB();
  await db.run("DELETE FROM users WHERE id = 'user_clerk_test'");
  await db.run("DELETE FROM users WHERE username = 'test_clerk_updated'");
  console.log("Cleaned.");
}

clean().catch(console.error);
