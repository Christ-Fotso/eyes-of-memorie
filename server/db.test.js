import { test } from 'node:test';
import assert from 'node:assert';
import { initDB, getDB, hashPassword, verifyPassword } from './db.js';

test('Password Hashing and Verification Tests', async (t) => {
  await t.test('should successfully hash and verify a password', () => {
    const password = 'MySecretPassword123';
    const hashed = hashPassword(password);
    
    assert.ok(hashed, 'Hashed password should not be empty');
    assert.ok(hashed.includes(':'), 'Hashed password should contain salt and hash separated by a colon');
    
    const isValid = verifyPassword(password, hashed);
    assert.strictEqual(isValid, true, 'Password verification should succeed with the correct password');
  });

  await t.test('should fail verification with an incorrect password', () => {
    const password = 'MySecretPassword123';
    const hashed = hashPassword(password);
    
    const isInvalid = verifyPassword('WrongPassword', hashed);
    assert.strictEqual(isInvalid, false, 'Password verification should fail with a wrong password');
  });

  await t.test('should handle empty or null password inputs gracefully', () => {
    const hashed = hashPassword('');
    assert.ok(hashed, 'Should hash empty password');
    assert.strictEqual(verifyPassword('', hashed), true, 'Should verify empty password correctly');
    assert.strictEqual(verifyPassword(null, hashed), false, 'Should fail verification for null password input');
  });
});

test('Database User and Clerk Sync Operations', async (t) => {
  // Ensure database is initialized
  await initDB();
  const db = getDB();

  const testClerkId = 'test_clerk_user_' + Date.now();

  await t.test('should successfully insert a new Clerk user', async () => {
    const username = 'test_clerk_username';
    const email = 'clerk_test@example.com';
    const name = 'Test Clerk Name';
    const dummyPassword = hashPassword('dummy_pass');

    // Simulate insert from clerk-sync
    await db.run(
      'INSERT INTO users (id, username, email, password, name) VALUES (?, ?, ?, ?, ?)',
      testClerkId, username, email, dummyPassword, name
    );

    // Verify insertion
    const user = await db.get('SELECT * FROM users WHERE id = ?', testClerkId);
    assert.ok(user, 'User should exist in database');
    assert.strictEqual(user.username, username, 'Username should match');
    assert.strictEqual(user.email, email, 'Email should match');
    assert.strictEqual(user.name, name, 'Name should match');
  });

  await t.test('should successfully update an existing Clerk user', async () => {
    const updatedUsername = 'test_clerk_updated';
    const updatedEmail = 'clerk_updated@example.com';
    const updatedName = 'Test Clerk Updated Name';

    await db.run(
      'UPDATE users SET username = ?, email = ?, name = ? WHERE id = ?',
      updatedUsername, updatedEmail, updatedName, testClerkId
    );

    // Verify updates
    const user = await db.get('SELECT * FROM users WHERE id = ?', testClerkId);
    assert.strictEqual(user.username, updatedUsername, 'Username should be updated');
    assert.strictEqual(user.email, updatedEmail, 'Email should be updated');
    assert.strictEqual(user.name, updatedName, 'Name should be updated');
  });

  // Cleanup test user
  await db.run('DELETE FROM users WHERE id = ?', testClerkId);
});

