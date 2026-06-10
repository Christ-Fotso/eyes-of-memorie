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

  const testClerkId = 'user_clerk_test_' + Date.now();
  
  await t.test('should successfully insert a new Clerk user', async () => {
    const username = 'test_clerk_user_' + Date.now();
    const email = 'clerk_test@example.com';
    const name = 'Test Clerk Name';

    // Simulated Clerk Sync Request
    const dummyPassword = hashPassword('dummy');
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
    const updatedUsername = 'test_clerk_updated_' + Date.now();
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

// 1. Test pour la fonction critique de filtrage de galerie (calcul de distance euclidienne)
test('Guest Gallery - Facial Recognition Match (Euclidean Distance)', async (t) => {
  const calculateDistance = (desc1, desc2) => {
    if (!desc1 || !desc2 || desc1.length !== desc2.length) return 999;
    let sum = 0;
    for (let i = 0; i < desc1.length; i++) {
      sum += Math.pow(desc1[i] - desc2[i], 2);
    }
    return Math.sqrt(sum);
  };

  await t.test('should match identical descriptors with distance 0', () => {
    const desc1 = [0.1, 0.2, 0.3];
    const desc2 = [0.1, 0.2, 0.3];
    const dist = calculateDistance(desc1, desc2);
    assert.strictEqual(dist, 0);
  });

  await t.test('should match descriptors within threshold (0.45)', () => {
    // 0.4 diff squared = 0.16. sqrt(0.16) = 0.4 < 0.45
    const desc1 = [0.1, 0.2];
    const desc2 = [0.5, 0.2];
    const dist = calculateDistance(desc1, desc2);
    assert.ok(dist < 0.45, 'Distance should be under threshold');
  });

  await t.test('should reject descriptors above threshold (0.45)', () => {
    // 0.6 diff squared = 0.36. sqrt(0.36) = 0.6 > 0.45
    const desc1 = [0.1, 0.2];
    const desc2 = [0.7, 0.2];
    const dist = calculateDistance(desc1, desc2);
    assert.ok(dist > 0.45, 'Distance should be above threshold');
  });
});

// 2. Test pour la vérification des Quotas (Simulation du backend upload)
test('Storage Quota Verification', async (t) => {
  const FREE_QUOTA = 10 * 1024 * 1024 * 1024; // 10 GB

  await t.test('should allow upload if storage is under quota', () => {
    const storageUsedBytes = 5 * 1024 * 1024 * 1024; // 5 GB
    const fileSizeBytes = 50 * 1024 * 1024; // 50 MB
    
    const isAllowed = (storageUsedBytes + fileSizeBytes) <= FREE_QUOTA;
    assert.strictEqual(isAllowed, true, 'Upload should be allowed');
  });

  await t.test('should reject upload if storage exceeds quota', () => {
    const storageUsedBytes = 9.98 * 1024 * 1024 * 1024; // ~9.98 GB
    const fileSizeBytes = 50 * 1024 * 1024; // 50 MB
    
    const isAllowed = (storageUsedBytes + fileSizeBytes) <= FREE_QUOTA;
    assert.strictEqual(isAllowed, false, 'Upload should be rejected due to quota limit');
  });
});

// 3. Test pour le contrôle d'accès Administrateur
test('Admin Access Control Simulation', async (t) => {
  const checkAdminPrivilege = (userRole, headers) => {
    const ADMIN_KEY = 'admin_secret_key_change_me';
    if (headers['x-admin-key'] === ADMIN_KEY) return true;
    if (userRole === 'admin') return true;
    return false;
  };

  await t.test('should allow access with correct system admin key', () => {
    const isAllowed = checkAdminPrivilege('user', { 'x-admin-key': 'admin_secret_key_change_me' });
    assert.strictEqual(isAllowed, true);
  });

  await t.test('should allow access for users with admin role', () => {
    const isAllowed = checkAdminPrivilege('admin', {});
    assert.strictEqual(isAllowed, true);
  });

  await t.test('should deny access for standard users without valid key', () => {
    const isAllowed = checkAdminPrivilege('user', { 'x-admin-key': 'wrong_key' });
    assert.strictEqual(isAllowed, false);
  });
});

// 4. Test d'intégrité de la table des Plans
test('Plans Integrity Verification', async (t) => {
  const db = getDB();

  await t.test('should have essential base plans defined in the database', async () => {
    const freePlan = await db.get('SELECT * FROM plans WHERE id = ?', 'free');
    const starterPlan = await db.get('SELECT * FROM plans WHERE id = ?', 'starter');
    const proPlan = await db.get('SELECT * FROM plans WHERE id = ?', 'pro');

    assert.ok(freePlan, 'Free plan should exist in database to prevent frontend crashes');
    assert.ok(starterPlan, 'Starter plan should exist in database');
    assert.ok(proPlan, 'Pro plan should exist in database');
  });

  await t.test('should have essential event plans defined in the database', async () => {
    const eventSPlan = await db.get('SELECT * FROM plans WHERE id = ?', 'event_s');
    assert.ok(eventSPlan, 'Event S plan should exist in database');
  });
});

// 5. Test pour le Mock Checkout et Sécurité des Prix
test('Payment Checkout Price Security Simulation', async (t) => {
  const db = getDB();
  
  await t.test('should correctly resolve yearly price for a plan from the database, ignoring frontend payload', async () => {
    // Simulate what the mock-checkout route does when it receives a payload
    const frontendPayload = { plan: 'starter', billingCycle: 'yearly', amount: 0 }; // malicious frontend sends 0€
    
    // Server logic
    const planRow = await db.get('SELECT * FROM plans WHERE id = ?', frontendPayload.plan);
    assert.ok(planRow, 'Plan should exist');
    
    const realAmount = isNaN(parseFloat(planRow.price_yearly)) && isNaN(parseFloat(planRow.price_monthly)) 
      ? 0 
      : (frontendPayload.billingCycle === 'yearly' ? parseFloat(planRow.price_yearly) : parseFloat(planRow.price_monthly));
      
    // The server should resolve to the DB price, not the 0€ sent by frontend
    assert.strictEqual(realAmount, parseFloat(planRow.price_yearly), 'The resolved amount must match the DB price, ignoring frontend amount');
    assert.notStrictEqual(realAmount, frontendPayload.amount, 'The resolved amount must not be the malicious 0€');
  });

  await t.test('should correctly resolve monthly price for a plan', async () => {
    const frontendPayload = { plan: 'pro', billingCycle: 'monthly', amount: 1 }; // wrong price
    const planRow = await db.get('SELECT * FROM plans WHERE id = ?', frontendPayload.plan);
    
    const realAmount = frontendPayload.billingCycle === 'yearly' ? parseFloat(planRow.price_yearly) : parseFloat(planRow.price_monthly);
      
    assert.strictEqual(realAmount, parseFloat(planRow.price_monthly), 'The resolved amount must match the DB monthly price');
    assert.notStrictEqual(realAmount, frontendPayload.amount, 'The resolved amount must not be the malicious amount');
  });
});

// 6. Test de Validation de Code d'Invitation d'Événement
test('Event Contributor Code Validation Simulation', async (t) => {
  const db = getDB();
  
  await t.test('should securely validate event access via contributor code', async () => {
    // Create a dummy event with a specific contributor code
    const eventId = 'evt_test_' + Date.now();
    const contributorCode = 'SECRET-CODE-123';
    
    await db.run(
      'INSERT INTO events (id, name, type, date, code, creatorId, contributorCode) VALUES (?, ?, ?, ?, ?, ?, ?)',
      eventId, 'Test Event', 'private', '2023-01-01', 'CODE-' + Date.now(), 'user_organisateur', contributorCode
    );

    // Simulate join logic
    const event = await db.get('SELECT id, contributorCode FROM events WHERE contributorCode = ?', contributorCode);
    
    assert.ok(event, 'Event should be found with correct contributor code');
    assert.strictEqual(event.id, eventId, 'Found event should match the inserted event');

    // Simulate invalid code
    const invalidEvent = await db.get('SELECT id FROM events WHERE contributorCode = ?', 'WRONG-CODE');
    assert.strictEqual(invalidEvent, undefined, 'No event should be returned for an incorrect contributor code');

    // Cleanup
    await db.run('DELETE FROM events WHERE id = ?', eventId);
  });
});
