import { test } from 'node:test';
import assert from 'node:assert';
import { hashPassword, verifyPassword } from './db.js';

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
