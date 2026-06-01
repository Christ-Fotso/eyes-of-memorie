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
  if (!storedPassword) return false;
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
      password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      date TEXT NOT NULL,
      code TEXT UNIQUE NOT NULL,
      creatorId TEXT NOT NULL,
      contributorCode TEXT UNIQUE NOT NULL,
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
      faces TEXT NOT NULL, -- Array of faces stored as JSON string
      FOREIGN KEY (eventId) REFERENCES events (id) ON DELETE CASCADE
    );
  `);

  console.log('SQLite database initialized successfully.');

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
