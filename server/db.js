import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_FILE = path.join(__dirname, 'database.db');
const JSON_DB_FILE = path.join(__dirname, 'database.json');

let db;

// Hash password using PBKDF2
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

// Verify password with fallback for plain-text
export function verifyPassword(password, storedPassword) {
  if (typeof password !== 'string' || !storedPassword) return false;
  if (!storedPassword.includes(':')) {
    // Fallback for plain-text passwords
    return password === storedPassword;
  }
  const [salt, originalHash] = storedPassword.split(':');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === originalHash;
}

export async function initDB() {
  // Open SQLite database
  db = await open({
    filename: DB_FILE,
    driver: sqlite3.Database
  });

  // Enable foreign key constraints
  await db.run('PRAGMA foreign_keys = ON');

  // Create tables
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT,
      password TEXT NOT NULL,
      name TEXT,
      role TEXT,
      bio TEXT,
      descriptor TEXT,
      selfiePath TEXT,
      isIdentifiable INTEGER NOT NULL DEFAULT 1,
      plan TEXT NOT NULL DEFAULT 'free',
      storageUsedBytes INTEGER NOT NULL DEFAULT 0,
      planExpiresAt TEXT
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      date TEXT NOT NULL,
      code TEXT UNIQUE NOT NULL,
      creatorId TEXT NOT NULL,
      contributorCode TEXT UNIQUE NOT NULL,
      contributorsByDefault INTEGER NOT NULL DEFAULT 0,
      plan TEXT NOT NULL DEFAULT 'free',
      storageUsedBytes INTEGER NOT NULL DEFAULT 0,
      storageQuotaBytes INTEGER NOT NULL DEFAULT 21474836480,
      FOREIGN KEY (creatorId) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS event_members (
      eventId TEXT NOT NULL,
      userId TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT,
      bio TEXT,
      isContributor INTEGER NOT NULL DEFAULT 0,
      descriptor TEXT, -- Array of 128 floats stored as JSON string
      selfiePath TEXT,
      isIdentifiable INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (eventId, userId),
      FOREIGN KEY (eventId) REFERENCES events (id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS photos (
      id TEXT PRIMARY KEY,
      eventId TEXT NOT NULL,
      filename TEXT NOT NULL,
      path TEXT NOT NULL,
      uploadedBy TEXT NOT NULL,
      uploaderName TEXT NOT NULL,
      uploadedAt TEXT NOT NULL,
      faces TEXT NOT NULL,
      fileSizeBytes INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (eventId) REFERENCES events (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      type TEXT NOT NULL,
      plan TEXT NOT NULL,
      eventId TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      quotaBytes INTEGER NOT NULL,
      createdAt TEXT NOT NULL,
      expiresAt TEXT,
      amount REAL,
      notes TEXT,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admin_notifications (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      userId TEXT,
      eventId TEXT,
      plan TEXT,
      amount REAL,
      message TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      isRead INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Migration for existing users table
  try {
    const columns = await db.all("PRAGMA table_info(users)");
    const columnNames = columns.map(c => c.name);
    if (!columnNames.includes('name')) {
      await db.run("ALTER TABLE users ADD COLUMN name TEXT");
      console.log('Added column "name" to users table');
    }
    if (!columnNames.includes('role')) {
      await db.run("ALTER TABLE users ADD COLUMN role TEXT");
      console.log('Added column "role" to users table');
    }
    if (!columnNames.includes('bio')) {
      await db.run("ALTER TABLE users ADD COLUMN bio TEXT");
      console.log('Added column "bio" to users table');
    }
    if (!columnNames.includes('descriptor')) {
      await db.run("ALTER TABLE users ADD COLUMN descriptor TEXT");
      console.log('Added column "descriptor" to users table');
    }
    if (!columnNames.includes('selfiePath')) {
      await db.run("ALTER TABLE users ADD COLUMN selfiePath TEXT");
      console.log('Added column "selfiePath" to users table');
    }
    if (!columnNames.includes('isIdentifiable')) {
      await db.run("ALTER TABLE users ADD COLUMN isIdentifiable INTEGER NOT NULL DEFAULT 1");
      console.log('Added column "isIdentifiable" to users table');
    }
  } catch (migErr) {
    console.error('Error running migrations on users table:', migErr);
  }

  // Migration for existing event_members table
  try {
    const columns = await db.all("PRAGMA table_info(event_members)");
    const columnNames = columns.map(c => c.name);
    if (!columnNames.includes('isIdentifiable')) {
      await db.run("ALTER TABLE event_members ADD COLUMN isIdentifiable INTEGER NOT NULL DEFAULT 1");
      console.log('Added column "isIdentifiable" to event_members table');
    }
  } catch (migErr) {
    console.error('Error running migrations on event_members table:', migErr);
  }

  // Migration for existing events table
  try {
    const columns = await db.all("PRAGMA table_info(events)");
    const columnNames = columns.map(c => c.name);
    if (!columnNames.includes('contributorsByDefault')) {
      await db.run("ALTER TABLE events ADD COLUMN contributorsByDefault INTEGER NOT NULL DEFAULT 0");
      console.log('Added column "contributorsByDefault" to events table');
    }
    if (!columnNames.includes('plan')) {
      await db.run("ALTER TABLE events ADD COLUMN plan TEXT NOT NULL DEFAULT 'free'");
      console.log('Added column "plan" to events table');
    }
    if (!columnNames.includes('storageUsedBytes')) {
      await db.run("ALTER TABLE events ADD COLUMN storageUsedBytes INTEGER NOT NULL DEFAULT 0");
      console.log('Added column "storageUsedBytes" to events table');
    }
    if (!columnNames.includes('storageQuotaBytes')) {
      // 20 GB default = 21474836480 bytes
      await db.run("ALTER TABLE events ADD COLUMN storageQuotaBytes INTEGER NOT NULL DEFAULT 21474836480");
      console.log('Added column "storageQuotaBytes" to events table');
    }
  } catch (migErr) {
    console.error('Error running migrations on events table:', migErr);
  }

  // Migration for existing users table — premium columns
  try {
    const columns = await db.all("PRAGMA table_info(users)");
    const columnNames = columns.map(c => c.name);
    if (!columnNames.includes('plan')) {
      await db.run("ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free'");
      console.log('Added column "plan" to users table');
    }
    if (!columnNames.includes('storageUsedBytes')) {
      await db.run("ALTER TABLE users ADD COLUMN storageUsedBytes INTEGER NOT NULL DEFAULT 0");
      console.log('Added column "storageUsedBytes" to users table');
    }
    if (!columnNames.includes('planExpiresAt')) {
      await db.run("ALTER TABLE users ADD COLUMN planExpiresAt TEXT");
      console.log('Added column "planExpiresAt" to users table');
    }
  } catch (migErr) {
    console.error('Error running migrations on users table (premium):', migErr);
  }

  // Migration for photos table — file size tracking
  try {
    const columns = await db.all("PRAGMA table_info(photos)");
    const columnNames = columns.map(c => c.name);
    if (!columnNames.includes('fileSizeBytes')) {
      await db.run("ALTER TABLE photos ADD COLUMN fileSizeBytes INTEGER NOT NULL DEFAULT 0");
      console.log('Added column "fileSizeBytes" to photos table');
    }
  } catch (migErr) {
    console.error('Error running migrations on photos table:', migErr);
  }

  console.log('SQLite database initialized successfully.');

  // Adjust existing events' storage limit for free plans
  try {
    await db.run("UPDATE events SET storageQuotaBytes = 21474836480 WHERE plan = 'free' AND storageQuotaBytes = 32212254720");
    console.log('Adjusted existing free events to new 20 GB quota.');
  } catch (adjustErr) {
    console.error('Error adjusting existing events quota:', adjustErr);
  }

  // Run migration if old database.json exists
  await migrateFromJSON();

  // Pre-seed test users
  try {
    const testUsers = [
      { id: 'user_organisateur', username: 'organisateur', email: 'organisateur@eyesofmemorie.com', password: 'AZERTY123' },
      { id: 'user_sophie', username: 'invite_sophie', email: 'sophie@eyesofmemorie.com', password: 'AZERTY123' },
      { id: 'user_pierre', username: 'contributeur_pierre', email: 'pierre@eyesofmemorie.com', password: 'AZERTY123' },
      { id: 'user_marie', username: 'marie_laure', email: 'marie@eyesofmemorie.com', password: 'AZERTY123' }
    ];

    for (const u of testUsers) {
      const exists = await db.get('SELECT 1 FROM users WHERE TRIM(LOWER(username)) = ?', u.username.toLowerCase());
      if (!exists) {
        const hashedPassword = hashPassword(u.password);
        await db.run(
          'INSERT INTO users (id, username, email, password) VALUES (?, ?, ?, ?)',
          u.id, u.username, u.email, hashedPassword
        );
        console.log(`Seeded test user: ${u.username}`);
      }
    }
  } catch (seedError) {
    console.error('Error seeding test users:', seedError);
  }

  return db;
}

export function getDB() {
  if (!db) {
    throw new Error('Database not initialized. Call initDB() first.');
  }
  return db;
}

async function migrateFromJSON() {
  if (!existsSync(JSON_DB_FILE)) {
    return;
  }

  try {
    console.log('Found legacy database.json. Migrating to SQLite...');
    const data = await fs.readFile(JSON_DB_FILE, 'utf8');
    const jsonDB = JSON.parse(data);

    // 1. Migrate Users
    let usersMigrated = 0;
    if (jsonDB.users && Array.isArray(jsonDB.users)) {
      for (const u of jsonDB.users) {
        try {
          await db.run(
            `INSERT OR IGNORE INTO users (id, username, email, password) VALUES (?, ?, ?, ?)`,
            u.id, u.username, u.email || '', u.password
          );
          usersMigrated++;
        } catch (err) {
          console.warn(`Warning: failed to migrate user ${u.id}:`, err.message);
        }
      }
      console.log(`Migrated ${usersMigrated}/${jsonDB.users.length} users.`);
    }

    // 2. Migrate Events
    let eventsMigrated = 0;
    if (jsonDB.events && Array.isArray(jsonDB.events)) {
      for (const e of jsonDB.events) {
        try {
          await db.run(
            `INSERT OR IGNORE INTO events (id, name, type, date, code, creatorId, contributorCode) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            e.id, e.name, e.type, e.date, e.code, e.creatorId, e.contributorCode
          );
          eventsMigrated++;
        } catch (err) {
          console.warn(`Warning: failed to migrate event ${e.id}:`, err.message);
        }
      }
      console.log(`Migrated ${eventsMigrated}/${jsonDB.events.length} events.`);
    }

    // 3. Migrate Event Members
    let membersMigrated = 0;
    if (jsonDB.event_members && Array.isArray(jsonDB.event_members)) {
      for (const m of jsonDB.event_members) {
        try {
          const descriptorStr = m.descriptor ? JSON.stringify(m.descriptor) : null;
          await db.run(
            `INSERT OR IGNORE INTO event_members (eventId, userId, name, role, bio, isContributor, descriptor, selfiePath) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            m.eventId,
            m.userId,
            m.name || '',
            m.role || 'Invité',
            m.bio || '',
            m.isContributor ? 1 : 0,
            descriptorStr,
            m.selfiePath || null
          );
          membersMigrated++;
        } catch (err) {
          console.warn(`Warning: failed to migrate member ${m.userId} in event ${m.eventId}:`, err.message);
        }
      }
      console.log(`Migrated ${membersMigrated}/${jsonDB.event_members.length} event members.`);
    }

    // 4. Migrate Photos
    let photosMigrated = 0;
    if (jsonDB.photos && Array.isArray(jsonDB.photos)) {
      for (const p of jsonDB.photos) {
        try {
          const facesStr = p.faces ? JSON.stringify(p.faces) : '[]';
          await db.run(
            `INSERT OR IGNORE INTO photos (id, eventId, filename, path, uploadedBy, uploaderName, uploadedAt, faces) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            p.id, p.eventId, p.filename, p.path, p.uploadedBy, p.uploaderName, p.uploadedAt, facesStr
          );
          photosMigrated++;
        } catch (err) {
          console.warn(`Warning: failed to migrate photo ${p.id}:`, err.message);
        }
      }
      console.log(`Migrated ${photosMigrated}/${jsonDB.photos.length} photos.`);
    }

    // Rename database.json to database.json.bak to prevent migrating again and act as a backup
    const backupPath = JSON_DB_FILE + '.bak';
    await fs.rename(JSON_DB_FILE, backupPath);
    console.log(`Migration finished. Legacy database.json renamed to database.json.bak`);
  } catch (error) {
    console.error('Error migrating database.json to SQLite:', error);
  }
}
