import { initDB, getDB, hashPassword } from './db.js';

async function insertAdmin() {
  await initDB();
  const db = getDB();
  const email = 'fotsoarole@yahoo.com';
  const password = 'Doliprane@1';
  const hashedPassword = hashPassword(password);
  
  // Check if exists by email
  const existingUser = await db.get('SELECT * FROM users WHERE email = ?', email);
  
  if (existingUser) {
    console.log('User exists. Updating role to admin and updating password.');
    await db.run(
      'UPDATE users SET role = ?, password = ? WHERE email = ?',
      'admin', hashedPassword, email
    );
  } else {
    console.log('User does not exist. Inserting new admin user.');
    const userId = 'admin_' + Date.now();
    await db.run(
      'INSERT INTO users (id, username, email, password, role) VALUES (?, ?, ?, ?, ?)',
      userId, 'fotsoarole', email, hashedPassword, 'admin'
    );
  }
  console.log('Admin user successfully configured!');
}

insertAdmin().catch(console.error);
