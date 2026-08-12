import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { initDB, getDB, hashPassword, verifyPassword } from './db.js';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2023-10-16',
});
// Optional import — server starts even if fluent-ffmpeg is not installed
let ffmpeg = null;
try {
  const ffmpegModule = await import('fluent-ffmpeg');
  ffmpeg = ffmpegModule.default;
} catch (_) {
  console.warn('[WARN] fluent-ffmpeg not available — video compression disabled.');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Trust the reverse proxy (Nginx) — required for express-rate-limit behind a proxy
app.set('trust proxy', 1);

// Security Middleware: Set HTTP headers to protect against common web vulnerabilities (XSS, clickjacking, etc.)
app.use(helmet({
  crossOriginResourcePolicy: false, // Permettre le chargement des images cross-origin si nécessaire
  contentSecurityPolicy: false, // Désactivé temporairement car il bloque les scripts de Clerk.com
}));

// Security Middleware: Rate Limiting to prevent brute-force and DDoS (BurpSuite repetitive requests)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: { error: 'Trop de requêtes depuis cette IP, veuillez réessayer plus tard.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Limit each IP to 50 login/register requests per windowMs
  message: { error: 'Trop de tentatives de connexion, veuillez réessayer dans 15 minutes.' }
});

app.use(globalLimiter);

// Appliquer le limiteur strict sur les routes d'authentification
app.use('/api/auth/', authLimiter);

// Enable CORS
app.use(cors());

// Stripe Webhook needs the raw body
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error(`⚠️  Webhook signature verification failed: ${err.message}`);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Gérer l'événement Stripe
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    
    // On extrait les metadata qu'on a passées lors de la création de la session
    const { userId, eventId, plan, billingCycle, quotaBytes, realAmount, isEvent } = session.metadata;

    try {
      const db = getDB();
      const subId = 'sub_' + Date.now() + '_' + Math.round(Math.random() * 1000);
      const now = new Date().toISOString();
      const parsedQuota = parseInt(quotaBytes, 10);
      const parsedAmount = parseFloat(realAmount);

      let expiresAt = null;

      if (isEvent === 'true') {
        await db.run('UPDATE events SET plan = ? WHERE id = ?', plan, eventId);
      } else {
        const expirationDate = new Date();
        if (billingCycle === 'monthly') {
          expirationDate.setMonth(expirationDate.getMonth() + 1);
        } else {
          expirationDate.setFullYear(expirationDate.getFullYear() + 1);
        }
        expiresAt = expirationDate.toISOString();
        await db.run('UPDATE users SET plan = ?, planExpiresAt = ? WHERE id = ?', plan, expiresAt, userId);
      }

      await db.run(
        `INSERT INTO subscriptions (id, userId, type, plan, eventId, status, quotaBytes, createdAt, expiresAt, amount, notes)
         VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
        subId, userId || null, isEvent === 'true' ? 'event' : billingCycle, plan, eventId || null,
        parsedQuota, now, isEvent === 'true' ? null : expiresAt, parsedAmount, 'Paiement Stripe (Checkout) réussi'
      );

      if (isEvent === 'true') {
        await recalculateEventQuota(db, eventId);
      } else if (userId) {
        const userEvents = await db.all('SELECT id FROM events WHERE creatorId = ?', userId);
        for (let ue of userEvents) {
          await recalculateEventQuota(db, ue.id);
        }
      }

      // Create Admin notification
      const notifId = 'notif_' + Date.now() + '_' + Math.round(Math.random() * 1000);
      const message = isEvent === 'true'
        ? `Nouveau paiement événement : plan ${plan} pour event ${eventId} — ${parsedAmount}€`
        : `Nouveau abonnement : plan ${plan} pour user ${userId} — ${parsedAmount}€`;

      await db.run(
        `INSERT INTO admin_notifications (id, type, userId, eventId, plan, amount, message, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        notifId,
        isEvent === 'true' ? 'new_event_payment' : 'new_subscription',
        userId || null, eventId || null, plan, parsedAmount || null, message, now
      );

    } catch (err) {
      console.error('Error handling checkout.session.completed:', err);
      // We don't return 500 here to Stripe, because the event was received correctly. 
      // Or maybe we do to force a retry? It's better to log it.
    }
  }

  res.send();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Ensure upload folders exist
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const SELFIES_DIR = path.join(UPLOADS_DIR, 'selfies');
const EVENTS_DIR = path.join(UPLOADS_DIR, 'events');

async function ensureDirectories() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(SELFIES_DIR, { recursive: true });
  await fs.mkdir(EVENTS_DIR, { recursive: true });
}
await ensureDirectories();

// Serve uploads statically
app.use('/uploads', express.static(UPLOADS_DIR));

// Version endpoint — never cached, used by client to detect new deployments
const BUILD_TIME = Date.now().toString();
app.get('/api/version', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json({ v: BUILD_TIME });
});

// Initialize Database
await initDB();
setTimeout(() => {
  refreshCachedQuotas().catch(console.error);
}, 500);

// Helper to calculate Euclidean Distance between two face descriptors
function calculateDistance(desc1, desc2) {
  if (!desc1 || !desc2 || desc1.length !== desc2.length) return 999;
  let sum = 0;
  for (let i = 0; i < desc1.length; i++) {
    sum += Math.pow(desc1[i] - desc2[i], 2);
  }
  return Math.sqrt(sum);
}

// Helper to generate unique alphanumeric code for events
function generateEventCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Configure Multer for event photos upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, EVENTS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'event-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File filter to strictly allow only images and videos
const fileFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    'image/jpeg', 'image/png', 'image/webp', 'image/heic', 
    'video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'
  ];
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Type de fichier non autorisé. Seules les images (JPG, PNG, WEBP) et les vidéos (MP4, MOV, WEBM) sont acceptées.'), false);
  }
};

const upload = multer({ 
  storage,
  fileFilter,
  limits: { fileSize: 200 * 1024 * 1024 } // Limit to 200MB per file
});

/**
 * -------------------------------------------------------------
 * ROUTES D'AUTHENTIFICATION (COMPTES UTILISATEURS SANS PHOTOS)
 * -------------------------------------------------------------
 */

// Route de synchronisation Clerk
app.post('/api/auth/clerk-sync', async (req, res) => {
  const { id, username, email, name } = req.body;

  if (!id) {
    return res.status(400).json({ error: 'ID Clerk requis' });
  }

  try {
    const db = getDB();

    console.log(`[AUTH SYNC] Received ID: ${id}, Email: ${email}`);

    // Check if user already exists by ID
    let user = await db.get('SELECT * FROM users WHERE id = ?', id);
    console.log(`[AUTH SYNC] Found by ID?`, !!user);

    // Si on ne trouve pas par ID, on cherche par email pour fusionner les comptes (ex: le compte Admin créé localement)
    if (!user && email) {
      user = await db.get('SELECT * FROM users WHERE email = ?', email);
      console.log(`[AUTH SYNC] Found by Email?`, !!user);
      if (user) {
        // Mettre à jour l'ID local pour correspondre à l'ID Clerk
        console.log(`[AUTH SYNC] Merging account ID from ${user.id} to ${id} for email ${email}`);
        await db.run('UPDATE users SET id = ? WHERE email = ?', id, email);
      }
    }

    if (user) {
      // User exists, let's update their details if needed
      await db.run(
        'UPDATE users SET username = ?, email = ?, name = ? WHERE id = ?',
        username || user.username,
        email || user.email,
        name || user.name || '',
        id
      );
      
      const updatedUser = await db.get('SELECT id, username, email, name, role, plan FROM users WHERE id = ?', id);
      return res.json({
        success: true,
        user: {
          id: updatedUser.id,
          username: updatedUser.username,
          email: updatedUser.email,
          name: updatedUser.name,
          role: updatedUser.role, // Important: Renvoyer le rôle pour l'Admin
          plan: updatedUser.plan || 'free',
          isClerk: true
        }
      });
    } else {
      // User does not exist, let's insert them
      const dummyPassword = hashPassword(Math.random().toString() + Date.now().toString());
      await db.run(
        'INSERT INTO users (id, username, email, password, name) VALUES (?, ?, ?, ?, ?)',
        id,
        username || `user_${id}`,
        email || '',
        dummyPassword,
        name || ''
      );

      return res.json({
        success: true,
        user: { 
          id, 
          username: username || `user_${id}`, 
          email: email || '', 
          name: name || '',
          plan: 'free',
          isClerk: true 
        }
      });
    }
  } catch (error) {
    console.error('Clerk sync error:', error);
    res.status(500).json({ error: 'Erreur lors de la synchronisation de l\'utilisateur' });
  }
});

// 1. Inscription Utilisateur
app.post('/api/auth/register', async (req, res) => {
  const { username, email, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Nom d\'utilisateur et mot de passe requis' });
  }

  const trimmedUsername = username.trim();

  try {
    const db = getDB();

    // Check duplicate username (trimmed and case-insensitive)
    const exists = await db.get('SELECT 1 FROM users WHERE TRIM(LOWER(username)) = ?', trimmedUsername.toLowerCase());
    if (exists) {
      return res.status(400).json({ error: 'Ce nom d\'utilisateur est déjà pris' });
    }

    const userId = 'user_' + Date.now();
    const hashedPassword = hashPassword(password);
    await db.run(
      'INSERT INTO users (id, username, email, password) VALUES (?, ?, ?, ?)',
      userId, trimmedUsername, email || '', hashedPassword
    );

    // Create Admin notification for new user registration
    try {
      const notifId = 'notif_' + Date.now();
      const msg = `Nouvelle inscription : utilisateur "${trimmedUsername}" (${email || "sans email"}) a rejoint la plateforme.`;
      await db.run(
        `INSERT INTO admin_notifications (id, type, userId, eventId, plan, amount, message, createdAt)
         VALUES (?, 'new_user', ?, NULL, NULL, NULL, ?, ?)`,
        notifId, userId, msg, new Date().toISOString()
      );
    } catch (notifErr) {
      console.error('Error creating user register admin notification:', notifErr);
    }

    res.json({
      success: true,
      user: { id: userId, username: trimmedUsername, email: email || '', plan: 'free' }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Erreur lors de la création du compte' });
  }
});

// 2. Connexion Utilisateur
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  console.log(`[Login Attempt] Input Username: "${username}"`);

  if (!username || !password) {
    return res.status(400).json({ error: 'Identifiants manquants' });
  }

  const trimmedUsername = username.trim();
  try {
    const db = getDB();
    
    // Select user case-insensitively by username OR email
    const user = await db.get(
      'SELECT * FROM users WHERE TRIM(LOWER(username)) = ? OR TRIM(LOWER(email)) = ?',
      trimmedUsername.toLowerCase(),
      trimmedUsername.toLowerCase()
    );

    if (user && verifyPassword(password, user.password)) {
      console.log(`[Login Success] Matched user: "${user.username}"`);
      return res.json({
        success: true,
        user: { id: user.id, username: user.username, email: user.email, role: user.role, plan: user.plan || 'free' }
      });
    }

    console.log('[Login Failed] No match found or password incorrect');
    res.status(400).json({ error: 'Nom d\'utilisateur ou mot de passe incorrect' });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Erreur lors de la connexion' });
  }
});

// 2.b Récupérer le profil global de l'utilisateur
app.get('/api/users/:userId/profile', async (req, res) => {
  const { userId } = req.params;
  try {
    const db = getDB();
    const user = await db.get('SELECT name, role, bio, descriptor, selfiePath, isIdentifiable FROM users WHERE id = ?', userId);
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }

    res.json({
      success: true,
      profile: {
        name: user.name || '',
        role: user.role || '',
        bio: user.bio || '',
        selfiePath: user.selfiePath || null,
        descriptor: user.descriptor ? JSON.parse(user.descriptor) : null,
        isIdentifiable: user.isIdentifiable === 1
      }
    });
  } catch (error) {
    console.error('Fetch global profile error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération du profil' });
  }
});

// 2.c Enregistrer le profil global de l'utilisateur
app.post('/api/users/:userId/profile', async (req, res) => {
  const { userId } = req.params;
  const { name, role, bio, selfie, descriptor, isIdentifiable } = req.body;

  if (!name || !descriptor || !selfie) {
    return res.status(400).json({ error: 'Nom complet, photo et descripteur requis' });
  }

  try {
    const db = getDB();
    
    // Save base64 selfie
    const base64Data = selfie.replace(/^data:image\/\w+;base64,/, '');
    const extension = selfie.split(';')[0].split('/')[1] || 'jpg';
    const fileName = `global_${userId}.${extension}`;
    const filePath = path.join(SELFIES_DIR, fileName);

    await fs.writeFile(filePath, base64Data, { encoding: 'base64' });
    const selfiePath = `/uploads/selfies/${fileName}`;
    const descriptorStr = JSON.stringify(descriptor);
    const identifiableVal = isIdentifiable ? 1 : 0;

    // Update users table
    await db.run(
      `UPDATE users 
       SET name = ?, role = ?, bio = ?, descriptor = ?, selfiePath = ?, isIdentifiable = ? 
       WHERE id = ?`,
      name, role || '', bio || '', descriptorStr, selfiePath, identifiableVal, userId
    );

    // Propagation: update event_members entries for this user where descriptor is not yet configured
    await db.run(
      `UPDATE event_members 
       SET name = ?, role = ?, bio = ?, descriptor = ?, selfiePath = ?, isIdentifiable = ? 
       WHERE userId = ? AND descriptor IS NULL`,
      name, role || 'Invité', bio || '', descriptorStr, selfiePath, identifiableVal, userId
    );

    res.json({
      success: true,
      profile: {
        name,
        role: role || '',
        bio: bio || '',
        selfiePath,
        descriptor,
        isIdentifiable: identifiableVal === 1
      }
    });
  } catch (error) {
    console.error('Save global profile error:', error);
    res.status(500).json({ error: 'Erreur lors de la sauvegarde du profil' });
  }
});


/**
 * -------------------------------------------------------------
 * GESTION DES ÉVÉNEMENTS
 * -------------------------------------------------------------
 */

// 3. Obtenir les événements de l'utilisateur (Créés ou Joints)
app.get('/api/events/my-events', async (req, res) => {
  const { userId } = req.query;
  if (!userId) {
    return res.status(400).json({ error: 'userId requis' });
  }

  try {
    const db = getDB();

    // Find events where user is creator
    const createdEvents = await db.all('SELECT * FROM events WHERE creatorId = ?', userId);

    // Find events where user is a configured member (and not creator)
    const joinedEvents = await db.all(`
      SELECT e.* FROM events e
      JOIN event_members em ON e.id = em.eventId
      WHERE em.userId = ? AND e.creatorId != ?
    `, userId, userId);

    res.json({
      success: true,
      created: createdEvents,
      joined: joinedEvents
    });
  } catch (error) {
    console.error('Fetch my-events error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des événements' });
  }
});

// 4. Créer un Événement
app.post('/api/events/create', async (req, res) => {
  const { name, type, date, creatorId, contributorsByDefault } = req.body;

  if (!name || !creatorId) {
    return res.status(400).json({ error: 'Nom de l\'événement et ID créateur requis' });
  }

  try {
    const db = getDB();

    // Check duplicate code until we get a unique one
    let code = generateEventCode();
    let isUnique = false;
    while (!isUnique) {
      const codeExists = await db.get('SELECT 1 FROM events WHERE code = ?', code);
      if (!codeExists) {
        isUnique = true;
      } else {
        code = generateEventCode();
      }
    }

    const eventId = 'event_' + Date.now();
    const contributorCode = code + '-SHARE';
    const eventType = type || 'Mariage';
    const eventDate = date || new Date().toISOString().split('T')[0];
    const contributorsByDefaultVal = contributorsByDefault ? 1 : 0;

    await db.run(
      'INSERT INTO events (id, name, type, date, code, creatorId, contributorCode, contributorsByDefault) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      eventId, name, eventType, eventDate, code, creatorId, contributorCode, contributorsByDefaultVal
    );

    // Auto register the creator as a member and contributor (use global profile if exists)
    const creatorProfile = await db.get('SELECT name, role, bio, descriptor, selfiePath, isIdentifiable FROM users WHERE id = ?', creatorId);
    let memberName = 'Organisateur';
    let memberRole = 'Créateur';
    let memberBio = 'Créateur de l\'événement';
    let memberDescriptor = null;
    let memberSelfiePath = null;
    let memberIsIdentifiable = creatorProfile ? creatorProfile.isIdentifiable : 1;

    if (creatorProfile && creatorProfile.descriptor) {
      memberName = creatorProfile.name || memberName;
      memberRole = creatorProfile.role || memberRole;
      memberBio = creatorProfile.bio || memberBio;
      memberDescriptor = creatorProfile.descriptor;
      memberSelfiePath = creatorProfile.selfiePath;
    }

    await db.run(
      'INSERT INTO event_members (eventId, userId, name, role, bio, isContributor, descriptor, selfiePath, isIdentifiable) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      eventId, creatorId, memberName, memberRole, memberBio, 1, memberDescriptor, memberSelfiePath, memberIsIdentifiable
    );

    res.json({
      success: true,
      event: { id: eventId, name, type: eventType, date: eventDate, code, creatorId, contributorCode, contributorsByDefault: contributorsByDefaultVal }
    });
  } catch (error) {
    console.error('Error creating event:', error);
    res.status(500).json({ error: 'Erreur lors de la création de l\'événement' });
  }
});

// 4b. Modifier un Événement (Par l'organisateur)
app.post('/api/events/:eventId/update', async (req, res) => {
  const { eventId } = req.params;
  const { name, type, date, creatorId, contributorsByDefault } = req.body;

  if (!name || !creatorId) {
    return res.status(400).json({ error: 'Nom de l\'événement et ID créateur requis' });
  }

  try {
    const db = getDB();

    // Verify creator is indeed the creator
    const event = await db.get('SELECT * FROM events WHERE id = ?', eventId);
    if (!event) {
      return res.status(404).json({ error: 'Événement introuvable' });
    }

    if (event.creatorId !== creatorId) {
      return res.status(403).json({ error: 'Non autorisé' });
    }

    const contributorsByDefaultVal = contributorsByDefault ? 1 : 0;

    await db.run(
      `UPDATE events 
       SET name = ?, type = ?, date = ?, contributorsByDefault = ? 
       WHERE id = ?`,
      name, type || event.type, date || event.date, contributorsByDefaultVal, eventId
    );

    // If contributorsByDefault value changed, sync the existing member roles
    if (event.contributorsByDefault !== contributorsByDefaultVal) {
      if (contributorsByDefaultVal === 1) {
        // Promote all existing members to contributors
        await db.run('UPDATE event_members SET isContributor = 1 WHERE eventId = ?', eventId);
      } else {
        // Demote everyone except the creator
        await db.run('UPDATE event_members SET isContributor = 0 WHERE eventId = ? AND userId != ?', eventId, creatorId);
      }
    }

    // Retrieve updated event details
    const updatedEvent = await db.get('SELECT * FROM events WHERE id = ?', eventId);

    res.json({
      success: true,
      event: updatedEvent
    });
  } catch (error) {
    console.error('Error updating event:', error);
    res.status(500).json({ error: 'Erreur lors de la mise à jour de l\'événement' });
  }
});

// 5. Rejoindre un Événement (Validation du Code)
app.post('/api/events/join', async (req, res) => {
  const { code, userId } = req.body;

  if (!code || !userId) {
    return res.status(400).json({ error: 'Code d\'événement et ID utilisateur requis' });
  }

  try {
    const db = getDB();
    const event = await db.get('SELECT * FROM events WHERE UPPER(code) = ?', code.trim().toUpperCase());

    if (!event) {
      return res.status(404).json({ error: 'Code d\'événement introuvable. Veuillez vérifier la saisie.' });
    }

    // Check if already a member
    const member = await db.get('SELECT * FROM event_members WHERE eventId = ? AND userId = ?', event.id, userId);
    
    if (member) {
      // If they exist and already configured face
      const configured = !!member.descriptor;
      return res.json({
        success: true,
        event,
        alreadyMember: true,
        configured
      });
    }

    // Check if user has a global profile to auto-configure them
    const userProfile = await db.get('SELECT name, role, bio, descriptor, selfiePath, isIdentifiable FROM users WHERE id = ?', userId);
    let memberName = '';
    let memberRole = 'Invité';
    let memberBio = '';
    let memberDescriptor = null;
    let memberSelfiePath = null;
    let memberIsIdentifiable = userProfile ? userProfile.isIdentifiable : 1;
    let configured = false;

    if (userProfile && userProfile.descriptor) {
      memberName = userProfile.name || '';
      memberRole = userProfile.role || 'Invité';
      memberBio = userProfile.bio || '';
      memberDescriptor = userProfile.descriptor;
      memberSelfiePath = userProfile.selfiePath;
      configured = true;
    }

    const isContributorByDefault = event.contributorsByDefault ? 1 : 0;

    // Pre-add member as "pending" or "configured" based on global profile
    await db.run(
      'INSERT INTO event_members (eventId, userId, name, role, bio, isContributor, descriptor, selfiePath, isIdentifiable) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      event.id, userId, memberName, memberRole, memberBio, isContributorByDefault, memberDescriptor, memberSelfiePath, memberIsIdentifiable
    );

    res.json({
      success: true,
      event,
      alreadyMember: false,
      configured
    });
  } catch (error) {
    console.error('Join event error:', error);
    res.status(500).json({ error: 'Erreur lors du ralliement de l\'événement' });
  }
});

// 5b. Accéder à un Événement sans compte (anonymement, via code)
app.get('/api/events/anonymous/:code', async (req, res) => {
  const { code } = req.params;
  if (!code) {
    return res.status(400).json({ error: 'Code requis' });
  }

  try {
    const db = getDB();
    const event = await db.get('SELECT * FROM events WHERE UPPER(code) = ?', code.trim().toUpperCase());
    if (!event) {
      return res.status(404).json({ error: 'Événement introuvable.' });
    }

    res.json({ success: true, event });
  } catch (error) {
    console.error('Anonymous event access error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération de l\'événement' });
  }
});

// 6. Configurer Profil & Photo de l'invité pour un Événement
app.post('/api/events/join/config', async (req, res) => {
  const { eventId, userId, name, role, bio, selfie, descriptor, code, isIdentifiable } = req.body;

  if (!eventId || !userId || !name) {
    return res.status(400).json({ error: 'Paramètres requis manquants pour la configuration' });
  }

  try {
    const db = getDB();
    const event = await db.get('SELECT * FROM events WHERE id = ?', eventId);
    if (!event) {
      return res.status(404).json({ error: 'Événement introuvable' });
    }

    let selfiePath = null;
    let descriptorStr = null;

    if (selfie && descriptor) {
      // Verify if face is already registered in this event specifically
      const eventMembers = await db.all('SELECT * FROM event_members WHERE eventId = ? AND userId != ? AND descriptor IS NOT NULL', eventId, userId);
      
      for (const m of eventMembers) {
        const storedDescriptor = JSON.parse(m.descriptor);
        const distance = calculateDistance(storedDescriptor, descriptor);
        if (distance < 0.45) {
          return res.status(400).json({ error: 'Ce visage est déjà associé à un participant de cet événement.' });
        }
      }

      // Save base64 selfie
      const base64Data = selfie.replace(/^data:image\/\w+;base64,/, '');
      const extension = selfie.split(';')[0].split('/')[1] || 'jpg';
      const fileName = `${userId}_${eventId}.${extension}`;
      const filePath = path.join(SELFIES_DIR, fileName);

      await fs.writeFile(filePath, base64Data, { encoding: 'base64' });
      selfiePath = `/uploads/selfies/${fileName}`;
      descriptorStr = JSON.stringify(descriptor);
    }

    // Check if contributor code matches event contributor code
    const isContributor = code && code.trim().toUpperCase() === event.contributorCode.toUpperCase();

    // Check if member exists
    const existingMember = await db.get('SELECT * FROM event_members WHERE eventId = ? AND userId = ?', eventId, userId);
    
    const memberRole = role || 'Invité';
    const memberBio = bio || '';
    const contributorStatus = isContributor || (event.creatorId === userId) || (event.contributorsByDefault === 1) ? 1 : 0;
    const identifiableVal = isIdentifiable ? 1 : 0;

    if (existingMember) {
      if (selfiePath && descriptorStr) {
        await db.run(
          `UPDATE event_members 
           SET name = ?, role = ?, bio = ?, isContributor = ?, descriptor = ?, selfiePath = ?, isIdentifiable = ? 
           WHERE eventId = ? AND userId = ?`,
          name, memberRole, memberBio, contributorStatus, descriptorStr, selfiePath, identifiableVal, eventId, userId
        );
      } else {
        await db.run(
          `UPDATE event_members 
           SET name = ?, role = ?, bio = ?, isContributor = ?, isIdentifiable = ? 
           WHERE eventId = ? AND userId = ?`,
          name, memberRole, memberBio, contributorStatus, identifiableVal, eventId, userId
        );
      }
    } else {
      await db.run(
        `INSERT INTO event_members (eventId, userId, name, role, bio, isContributor, descriptor, selfiePath, isIdentifiable) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        eventId, userId, name, memberRole, memberBio, contributorStatus, descriptorStr, selfiePath, identifiableVal
      );
    }

    // Also update/set user's global Face ID profile
    if (selfiePath && descriptorStr) {
      await db.run(
        `UPDATE users 
         SET name = ?, role = ?, bio = ?, descriptor = ?, selfiePath = ?, isIdentifiable = ? 
         WHERE id = ?`,
        name, role || '', bio || '', descriptorStr, selfiePath, identifiableVal, userId
      );
    } else {
      await db.run(
        `UPDATE users 
         SET name = ?, role = ?, bio = ?, isIdentifiable = ? 
         WHERE id = ?`,
        name, role || '', bio || '', identifiableVal, userId
      );
    }

    // Retrieve updated/inserted member details to return correct selfiePath
    const updatedMember = await db.get('SELECT * FROM event_members WHERE eventId = ? AND userId = ?', eventId, userId);

    res.json({
      success: true,
      member: {
        eventId,
        userId,
        name,
        role: memberRole,
        bio: memberBio,
        isContributor: updatedMember.isContributor === 1,
        selfiePath: updatedMember.selfiePath,
        isIdentifiable: updatedMember.isIdentifiable === 1
      }
    });
  } catch (error) {
    console.error('Config event guest error:', error);
    res.status(500).json({ error: 'Erreur lors de l\'enregistrement du profil pour cet événement' });
  }
});

// 7. Promouvoir Invité en Contributeur de l'événement
app.post('/api/events/promote-contributor', async (req, res) => {
  const { eventId, userId, code } = req.body;

  if (!eventId || !userId || !code) {
    return res.status(400).json({ error: 'Paramètres manquants' });
  }

  try {
    const db = getDB();
    const event = await db.get('SELECT * FROM events WHERE id = ?', eventId);
    if (!event) {
      return res.status(404).json({ error: 'Événement non trouvé' });
    }

    if (code.trim().toUpperCase() !== event.contributorCode.toUpperCase()) {
      return res.status(400).json({ error: 'Code de contributeur invalide pour cet événement' });
    }

    const member = await db.get('SELECT * FROM event_members WHERE eventId = ? AND userId = ?', eventId, userId);
    if (!member) {
      return res.status(404).json({ error: 'Membre non trouvé dans cet événement' });
    }

    await db.run('UPDATE event_members SET isContributor = 1 WHERE eventId = ? AND userId = ?', eventId, userId);

    const updatedMember = await db.get('SELECT * FROM event_members WHERE eventId = ? AND userId = ?', eventId, userId);
    updatedMember.isContributor = updatedMember.isContributor === 1;

    res.json({ success: true, member: updatedMember });
  } catch (error) {
    console.error('Promote contributor error:', error);
    res.status(500).json({ error: 'Erreur lors de la promotion en contributeur' });
  }
});

// 8. Obtenir les membres d'un événement
app.get('/api/events/:eventId/members', async (req, res) => {
  const { eventId } = req.params;
  try {
    const db = getDB();
    const members = await db.all('SELECT * FROM event_members WHERE eventId = ?', eventId);

    const formattedMembers = members.map(m => ({
      userId: m.userId,
      name: m.name,
      role: m.role,
      bio: m.bio,
      selfiePath: m.selfiePath,
      isContributor: m.isContributor === 1,
      isIdentifiable: m.isIdentifiable === 1
    }));

    res.json({ success: true, members: formattedMembers });
  } catch (error) {
    console.error('Fetch members error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des membres' });
  }
});


// Route pour forcer le téléchargement d'un fichier (évite l'ouverture dans le navigateur)
app.get('/api/download-photo', async (req, res) => {
  const { filePath, filename } = req.query;

  if (!filePath) {
    return res.status(400).json({ error: 'filePath requis' });
  }

  try {
    const normalizedPath = path.normalize(filePath).replace(/^(\.\.(\/|\\|$))+/, '');
    const absolutePath = path.join(__dirname, normalizedPath);

    if (!absolutePath.startsWith(UPLOADS_DIR)) {
      return res.status(403).json({ error: 'Accès interdit' });
    }

    if (existsSync(absolutePath)) {
      // Fail-safe fallback: use the actual file name from the disk if filename is missing or 'undefined'
      const finalName = filename && filename !== 'undefined' ? filename : path.basename(absolutePath);
      res.download(absolutePath, finalName);
    } else {
      res.status(404).json({ error: 'Fichier non trouvé' });
    }
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Erreur lors du téléchargement' });
  }
});


/**
 * -------------------------------------------------------------
 * CHARGEMENT DES PHOTOS ET DÉTECTION PAR ÉVÉNEMENT
 * -------------------------------------------------------------
 */

// 9. Upload de Photo d'événement
app.post('/api/upload-event-photo', upload.single('image'), async (req, res) => {
  const { eventId, uploaderId, uploaderName, faces, compress } = req.body;

  if (!req.file || !eventId) {
    // Cleanup file if already saved by multer
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
    return res.status(400).json({ error: 'Fichier image et eventId requis' });
  }

  try {
    const db = getDB();
    let fileSizeBytes = req.file.size;
    let filename = req.file.filename;
    let filePath = `/uploads/events/${req.file.filename}`;

    // --- Compression Logic ---
    if (compress === 'true' && ffmpeg && req.file.mimetype.startsWith('video/')) {
      const compressedFilename = 'comp_' + req.file.filename + '.mp4';
      const compressedPathFull = path.join(EVENTS_DIR, compressedFilename);
      
      try {
        await new Promise((resolve, reject) => {
          ffmpeg(req.file.path)
            .videoCodec('libx264')
            .outputOptions(['-crf 28', '-preset fast'])
            .save(compressedPathFull)
            .on('end', () => resolve())
            .on('error', (err) => reject(err));
        });
        
        // Delete original and use compressed
        await fs.unlink(req.file.path).catch(() => {});
        filename = compressedFilename;
        filePath = `/uploads/events/${compressedFilename}`;
        const stats = await fs.stat(compressedPathFull);
        fileSizeBytes = stats.size;
      } catch (err) {
        console.error('Video compression failed, using original file:', err);
        // Fallback to original file
      }
    }

    // ── Quota check ────────────────────────────────────────────
    const event = await db.get('SELECT storageUsedBytes, storageQuotaBytes, plan FROM events WHERE id = ?', eventId);
    if (event) {
      const used  = event.storageUsedBytes  || 0;
      const quota = event.storageQuotaBytes || 10737418240; // 10 GB default
      if (used + fileSizeBytes > quota) {
        if (filePath.startsWith('/uploads/events/')) {
          await fs.unlink(path.join(EVENTS_DIR, filename)).catch(() => {});
        } else {
          await fs.unlink(req.file.path).catch(() => {});
        }
        return res.status(413).json({
          error: `Quota de stockage dépassé. Utilisé : ${(used/1e9).toFixed(1)} GB / ${(quota/1e9).toFixed(0)} GB. Passez à un plan premium.`,
          quotaExceeded: true,
          used,
          quota
        });
      }
    }

    const parsedFaces = faces ? JSON.parse(faces) : [];
    const photoId     = 'photo_' + Date.now() + '_' + Math.round(Math.random() * 1000);
    const uploadedBy  = uploaderId || 'admin';
    const nameUploader = uploaderName || 'Organisateur';
    const uploadedAt  = new Date().toISOString();
    const facesStr    = JSON.stringify(parsedFaces);

    await db.run(
      `INSERT INTO photos (id, eventId, filename, path, uploadedBy, uploaderName, uploadedAt, faces, fileSizeBytes) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      photoId, eventId, filename, filePath, uploadedBy, nameUploader, uploadedAt, facesStr, fileSizeBytes
    );

    // Admin notification on photo upload
    try {
      const notifId = 'notif_' + Date.now() + '_' + Math.round(Math.random() * 1000);
      const msg = `Nouveau chargement : photo "${filename}" (${(fileSizeBytes / 1048576).toFixed(2)} MB) téléversée par "${nameUploader}" dans l'événement "${eventId}"`;
      await db.run(
        `INSERT INTO admin_notifications (id, type, userId, eventId, plan, amount, message, createdAt)
         VALUES (?, 'photo_upload', ?, ?, NULL, NULL, ?, ?)`,
        notifId, uploadedBy, eventId, msg, uploadedAt
      );
    } catch (notifErr) {
      console.error('Error creating photo upload admin notification:', notifErr);
    }

    // ── Increment storage used ──────────────────────────────────
    await db.run(
      'UPDATE events SET storageUsedBytes = storageUsedBytes + ? WHERE id = ?',
      fileSizeBytes, eventId
    );

    res.json({
      success: true,
      photo: {
        id: photoId,
        eventId,
        filename,
        path: filePath,
        uploadedBy,
        uploaderName: nameUploader,
        uploadedAt,
        faces: parsedFaces,
        fileSizeBytes
      }
    });
  } catch (error) {
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
    console.error('Upload processing error:', error);
    res.status(500).json({ error: 'Erreur lors du traitement de l\'image' });
  }
});

// 10. Obtenir les photos d'un invité (Reconnaissance faciale filtrée par Event)
app.get('/api/guest-photos/:eventId/:userId', async (req, res) => {
  const { eventId, userId } = req.params;
  try {
    const db = getDB();

    const member = await db.get('SELECT * FROM event_members WHERE eventId = ? AND userId = ?', eventId, userId);
    if (!member) {
      return res.status(404).json({ error: 'Membre non trouvé dans cet événement' });
    }

    // Filter event photos
    const eventPhotos = await db.all('SELECT * FROM photos WHERE eventId = ?', eventId);

    // If the member has no face descriptor, return all photos of the event
    if (!member.descriptor) {
      return res.json({ success: true, photos: eventPhotos });
    }

    const memberDescriptor = JSON.parse(member.descriptor);
    const matchingPhotos = [];
    const threshold = 0.45; // Stricter matching threshold

    for (const photo of eventPhotos) {
      let matched = false;
      let matchBox = null;
      const photoFaces = JSON.parse(photo.faces || '[]');

      for (const face of photoFaces) {
        const distance = calculateDistance(memberDescriptor, face.descriptor);
        if (distance < threshold) {
          matched = true;
          matchBox = face.box;
          break;
        }
      }

      if (matched) {
        matchingPhotos.push({
          id: photo.id,
          path: photo.path,
          filename: photo.filename,
          uploadedBy: photo.uploadedBy,
          uploaderName: photo.uploaderName,
          uploadedAt: photo.uploadedAt,
          matchBox
        });
      }
    }

    res.json({ success: true, photos: matchingPhotos });
  } catch (error) {
    console.error('Guest photos fetch error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des photos' });
  }
});

// 10b. Obtenir toutes les photos d'un Événement (accessible anonymement)
app.get('/api/events/:eventId/public-photos', async (req, res) => {
  const { eventId } = req.params;
  try {
    const db = getDB();
    const photos = await db.all('SELECT * FROM photos WHERE eventId = ? ORDER BY uploadedAt DESC', eventId);
    
    const formattedPhotos = photos.map(p => ({
      id: p.id,
      path: p.path,
      filename: p.filename,
      uploadedBy: p.uploadedBy,
      uploaderName: p.uploaderName,
      uploadedAt: p.uploadedAt,
      faces: p.faces ? JSON.parse(p.faces) : []
    }));

    res.json({ success: true, photos: formattedPhotos });
  } catch (error) {
    console.error('Fetch public photos error:', error);
    res.status(500).json({ error: 'Erreur lors du chargement des photos' });
  }
});

// 11. Obtenir les photos d'un contributeur spécifique pour un événement
app.get('/api/photos-by-uploader/:eventId/:uploaderId', async (req, res) => {
  const { eventId, uploaderId } = req.params;
  try {
    const db = getDB();
    const photos = await db.all('SELECT * FROM photos WHERE eventId = ? AND uploadedBy = ?', eventId, uploaderId);
    
    const parsedPhotos = photos.map(p => ({
      ...p,
      faces: JSON.parse(p.faces || '[]')
    }));

    res.json({ success: true, photos: parsedPhotos });
  } catch (error) {
    console.error('Fetch photos by uploader error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des photos' });
  }
});

// 12. Obtenir les contributeurs d'un événement
app.get('/api/contributors/:eventId', async (req, res) => {
  const { eventId } = req.params;
  try {
    const db = getDB();
    const contributors = await db.all('SELECT * FROM event_members WHERE eventId = ? AND isContributor = 1', eventId);

    const formattedContributors = contributors.map(m => ({
      id: m.userId,
      name: m.name || 'Organisateur',
      role: m.role || 'Organisateur',
      bio: m.bio || '',
      selfiePath: m.selfiePath || '/uploads/selfies/default.jpg'
    }));

    res.json({ success: true, contributors: formattedContributors });
  } catch (error) {
    console.error('Fetch contributors error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des contributeurs' });
  }
});

// 13. Identifier un invité par visage dans un Événement spécifique
app.post('/api/identify-guest', async (req, res) => {
  const { eventId, descriptor } = req.body;
  if (!eventId || !descriptor || !Array.isArray(descriptor)) {
    return res.status(400).json({ error: 'eventId et descripteur requis' });
  }

  try {
    const db = getDB();
    
    // Filter members of this event with registered face descriptors and who allow identification
    const eventMembers = await db.all('SELECT * FROM event_members WHERE eventId = ? AND descriptor IS NOT NULL AND isIdentifiable = 1', eventId);
    
    let bestMatch = null;
    let minDistance = 0.45; // Stricter matching threshold

    for (const member of eventMembers) {
      const memberDescriptor = JSON.parse(member.descriptor);
      const distance = calculateDistance(memberDescriptor, descriptor);
      if (distance < minDistance) {
        minDistance = distance;
        bestMatch = member;
      }
    }

    if (bestMatch) {
      return res.json({
        success: true,
        guest: {
          id: bestMatch.userId,
          name: bestMatch.name,
          role: bestMatch.role,
          bio: bestMatch.bio,
          isContributor: bestMatch.isContributor === 1,
          selfiePath: bestMatch.selfiePath
        },
        confidence: Math.round((1 - minDistance) * 100)
      });
    }

    res.json({ success: false, message: 'Personne non identifiée dans cet événement' });
  } catch (error) {
    console.error('Identify guest error:', error);
    res.status(500).json({ error: 'Erreur lors de l\'identification' });
  }
});


/**
 * -------------------------------------------------------------
 * API D'ADMINISTRATION POUR UN ÉVÉNEMENT
 * -------------------------------------------------------------
 */

// Middleware d'autorisation pour valider que le demandeur est le créateur de l'événement
async function checkEventCreator(req, res, next) {
  const eventId = req.params.eventId || req.query.eventId || req.body.eventId;
  const requesterId = req.headers['x-user-id'];

  if (!requesterId) {
    return res.status(401).json({ error: 'Identification requise (X-User-Id)' });
  }

  if (!eventId) {
    return res.status(400).json({ error: 'eventId requis pour la validation d\'accès' });
  }

  try {
    const db = getDB();
    const event = await db.get('SELECT creatorId FROM events WHERE id = ?', eventId);
    if (!event) {
      return res.status(404).json({ error: 'Événement non trouvé' });
    }

    if (event.creatorId !== requesterId) {
      return res.status(403).json({ error: 'Accès interdit : vous n\'êtes pas l\'organisateur de cet événement' });
    }

    next();
  } catch (err) {
    console.error('Auth verification middleware error:', err);
    res.status(500).json({ error: 'Erreur d\'autorisation' });
  }
}

// 14. Statistiques d'un événement
app.get('/api/admin/stats/:eventId', checkEventCreator, async (req, res) => {
  const { eventId } = req.params;
  try {
    const db = getDB();

    const photosCount = await db.get('SELECT COUNT(*) as count FROM photos WHERE eventId = ?', eventId);
    const guestsCount = await db.get('SELECT COUNT(*) as count FROM event_members WHERE eventId = ? AND descriptor IS NOT NULL', eventId);
    const contributorsCount = await db.get('SELECT COUNT(*) as count FROM event_members WHERE eventId = ? AND isContributor = 1', eventId);

    res.json({
      stats: {
        totalGuests: guestsCount ? guestsCount.count : 0,
        totalPhotos: photosCount ? photosCount.count : 0,
        totalContributors: contributorsCount ? contributorsCount.count : 0
      }
    });
  } catch (error) {
    console.error('Fetch stats error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des statistiques' });
  }
});

// 15. Toutes les photos d'un événement
app.get('/api/admin/photos/:eventId', checkEventCreator, async (req, res) => {
  const { eventId } = req.params;
  try {
    const db = getDB();
    const eventPhotos = await db.all('SELECT * FROM photos WHERE eventId = ?', eventId);
    
    const parsedPhotos = eventPhotos.map(p => ({
      ...p,
      faces: JSON.parse(p.faces || '[]')
    }));

    res.json({ success: true, photos: parsedPhotos });
  } catch (error) {
    console.error('Fetch admin photos error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des photos' });
  }
});

// 16. Tous les invités (membres) d'un événement
app.get('/api/admin/guests/:eventId', checkEventCreator, async (req, res) => {
  const { eventId } = req.params;
  try {
    const db = getDB();
    const eventMembers = await db.all('SELECT * FROM event_members WHERE eventId = ? AND descriptor IS NOT NULL', eventId);
    
    const formattedMembers = eventMembers.map(m => ({
      ...m,
      descriptor: JSON.parse(m.descriptor),
      isContributor: m.isContributor === 1
    }));

    res.json({ success: true, guests: formattedMembers });
  } catch (error) {
    console.error('Fetch admin guests error:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des invités' });
  }
});

// 17. Suppression d'une photo
app.delete('/api/admin/photos/:id', async (req, res) => {
  const { id } = req.params;
  const requesterId = req.headers['x-user-id'];

  if (!requesterId) {
    return res.status(401).json({ error: 'Identification requise (X-User-Id)' });
  }

  try {
    const db = getDB();
    const photo = await db.get('SELECT * FROM photos WHERE id = ?', id);
    if (!photo) {
      return res.status(404).json({ error: 'Photo non trouvée' });
    }

    const event = await db.get('SELECT creatorId FROM events WHERE id = ?', photo.eventId);
    if (!event || event.creatorId !== requesterId) {
      return res.status(403).json({ error: 'Accès interdit : vous n\'êtes pas l\'organisateur de cet événement' });
    }

    try {
      const absolutePath = path.join(__dirname, photo.path);
      if (existsSync(absolutePath)) {
        await fs.unlink(absolutePath);
      }
    } catch (err) {
      console.error('Error deleting photo file:', err);
    }

    await db.run('DELETE FROM photos WHERE id = ?', id);
    res.json({ success: true });
  } catch (error) {
    console.error('Delete photo error:', error);
    res.status(500).json({ error: 'Erreur lors de la suppression de la photo' });
  }
});

// 18. Suppression d'un membre d'événement
app.delete('/api/admin/events/:eventId/members/:userId', checkEventCreator, async (req, res) => {
  const { eventId, userId } = req.params;
  try {
    const db = getDB();
    const member = await db.get('SELECT * FROM event_members WHERE eventId = ? AND userId = ?', eventId, userId);
    if (!member) {
      return res.status(404).json({ error: 'Membre non trouvé' });
    }

    try {
      if (member.selfiePath) {
        const absolutePath = path.join(__dirname, member.selfiePath);
        if (existsSync(absolutePath)) {
          await fs.unlink(absolutePath);
        }
      }
    } catch (err) {
      console.error('Error deleting selfie file:', err);
    }

    await db.run('DELETE FROM event_members WHERE eventId = ? AND userId = ?', eventId, userId);
    res.json({ success: true });
  } catch (error) {
    console.error('Delete member error:', error);
    res.status(500).json({ error: 'Erreur lors de la suppression de l\'invité' });
  }
});

// 18.5 Co-hôtes (Team / Cohosts)
app.get('/api/admin/events/:eventId/cohosts', checkEventCreator, async (req, res) => {
  const { eventId } = req.params;
  try {
    const db = getDB();
    const cohosts = await db.all(
      'SELECT u.id, u.email, u.name, u.plan, c.addedAt FROM users u JOIN event_cohosts c ON u.id = c.userId WHERE c.eventId = ?', 
      eventId
    );
    res.json({ success: true, cohosts });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors de la récupération des co-hôtes' });
  }
});

app.post('/api/admin/events/:eventId/cohosts', checkEventCreator, async (req, res) => {
  const { eventId } = req.params;
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email requis' });
  try {
    const db = getDB();
    const user = await db.get('SELECT id FROM users WHERE email = ?', email);
    if (!user) return res.status(404).json({ error: 'Utilisateur non trouvé' });
    
    const event = await db.get('SELECT creatorId FROM events WHERE id = ?', eventId);
    if (event.creatorId === user.id) return res.status(400).json({ error: 'Le créateur ne peut pas être co-hôte' });

    await db.run('INSERT OR IGNORE INTO event_cohosts (eventId, userId, addedAt) VALUES (?, ?, ?)', eventId, user.id, new Date().toISOString());
    await recalculateEventQuota(db, eventId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Erreur lors de l'ajout du co-hôte" });
  }
});

app.delete('/api/admin/events/:eventId/cohosts/:userId', checkEventCreator, async (req, res) => {
  const { eventId, userId } = req.params;
  try {
    const db = getDB();
    await db.run('DELETE FROM event_cohosts WHERE eventId = ? AND userId = ?', eventId, userId);
    await recalculateEventQuota(db, eventId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Erreur lors de la suppression du co-hôte' });
  }
});

// 18b. Suppression d'un événement par l'organisateur (créateur)
app.delete('/api/events/:eventId', async (req, res) => {
  const { eventId } = req.params;
  const requesterId = req.headers['x-user-id'];

  if (!requesterId) return res.status(401).json({ error: 'Identification requise (X-User-Id)' });

  try {
    const db = getDB();
    const event = await db.get('SELECT creatorId FROM events WHERE id = ?', eventId);
    if (!event) return res.status(404).json({ error: 'Événement non trouvé' });
    if (event.creatorId !== requesterId) {
      return res.status(403).json({ error: 'Accès interdit : vous n\'êtes pas l\'organisateur de cet événement' });
    }

    // 1. Get and delete all event photo files from disk
    const eventPhotos = await db.all('SELECT path FROM photos WHERE eventId = ?', eventId);
    for (const p of eventPhotos) {
      const absolutePath = path.join(__dirname, p.path);
      await fs.unlink(absolutePath).catch(() => {});
    }

    // 2. Delete member selfies for members of this event
    const eventMembers = await db.all('SELECT selfiePath FROM event_members WHERE eventId = ?', eventId);
    for (const m of eventMembers) {
      if (m.selfiePath) {
        const absolutePath = path.join(__dirname, m.selfiePath);
        await fs.unlink(absolutePath).catch(() => {});
      }
    }

    // 3. Delete event from DB (ON DELETE CASCADE will automatically delete event_members, photos, subscriptions)
    await db.run('DELETE FROM events WHERE id = ?', eventId);

    console.log(`[EVENT DELETED] Event ID: ${eventId} deleted by User: ${requesterId}`);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete event error:', err);
    res.status(500).json({ error: 'Erreur lors de la suppression de l\'événement et de ses photos' });
  }
});


/**
 * ---------------------------------------------------------------
 * PREMIUM — QUOTAS ET PLANS
 * ---------------------------------------------------------------
 */
const ADMIN_KEY = process.env.ADMIN_KEY || 'admin_secret_key_change_me';

let PLAN_QUOTAS = {
  free:     10737418240,   // 10 GB
  starter:  64424509440,   // 60 GB
  pro:      107374182400,  // 100 GB
  event_s:  32212254720,   // 30 GB
  event_m:  64424509440,   // 60 GB
  event_l:  106300440576,  // 99 GB
};

async function refreshCachedQuotas() {
  try {
    const db = getDB();
    const dbPlans = await db.all('SELECT id, quota_gb FROM plans');
    if (dbPlans && dbPlans.length > 0) {
      for (const p of dbPlans) {
        PLAN_QUOTAS[p.id] = p.quota_gb * 1024 * 1024 * 1024;
      }
      console.log('[QUOTAS CACHE REFRESHED]', PLAN_QUOTAS);
    }
  } catch (err) {
    console.error('Error refreshing cached quotas:', err);
  }
}

async function recalculateEventQuota(db, eventId) {
  try {
    const event = await db.get('SELECT creatorId FROM events WHERE id = ?', eventId);
    if (!event) return;

    let totalQuotaBytes = 0;

    // 1. Creator's quota
    const creator = await db.get('SELECT plan FROM users WHERE id = ?', event.creatorId);
    totalQuotaBytes += PLAN_QUOTAS[creator?.plan || 'free'] || PLAN_QUOTAS.free;

    // 2. Co-hosts' quotas
    const cohosts = await db.all('SELECT u.plan FROM users u JOIN event_cohosts c ON u.id = c.userId WHERE c.eventId = ?', eventId);
    for (let ch of cohosts) {
      totalQuotaBytes += PLAN_QUOTAS[ch.plan || 'free'] || PLAN_QUOTAS.free;
    }

    // 3. Coffres-forts (event-specific active subscriptions)
    const addons = await db.all("SELECT quotaBytes FROM subscriptions WHERE eventId = ? AND status = 'active' AND type = 'event'", eventId);
    for (let addon of addons) {
      totalQuotaBytes += addon.quotaBytes;
    }

    // 4. Update the event
    await db.run('UPDATE events SET storageQuotaBytes = ? WHERE id = ?', totalQuotaBytes, eventId);
    console.log(`[QUOTA RECALC] Event ${eventId} updated to ${totalQuotaBytes} bytes`);
  } catch (err) {
    console.error('Error recalculating event quota:', err);
  }
}

async function checkSystemAdmin(req, res, next) {
  const adminKey = req.headers['x-admin-key'];
  if (adminKey === ADMIN_KEY) {
    return next();
  }

  const userId = req.headers['x-user-id'];
  console.log('[DEBUG] checkSystemAdmin userId:', userId);
  
  // Specific bypass for user ID
  if (userId === 'user_3EsqV4y0XPhXRuCHHIHHQ768trR') {
    return next();
  }

  if (userId) {
    try {
      const db = getDB();
      const user = await db.get('SELECT role FROM users WHERE id = ?', userId);
      console.log('[DEBUG] checkSystemAdmin user:', user);
      if (user && user.role === 'admin') {
        return next();
      }
    } catch (err) {
      console.error('checkSystemAdmin error:', err);
    }
  }

  res.status(403).json({ error: 'Accès interdit : privilèges administrateur requis' });
}

// GET /api/user/quota — quota de stockage de l'utilisateur et de ses événements
app.get('/api/user/quota', async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (!userId) return res.status(401).json({ error: 'Non autorisé' });

  try {
    const db = getDB();
    const user = await db.get('SELECT plan, storageUsedBytes, planExpiresAt FROM users WHERE id = ?', userId);
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });

    const quota = PLAN_QUOTAS[user.plan] || PLAN_QUOTAS.free;
    const used  = user.storageUsedBytes || 0;

    // Also get storage per event
    const events = await db.all(
      'SELECT id, name, plan, storageUsedBytes, storageQuotaBytes FROM events WHERE creatorId = ?',
      userId
    );

    res.json({
      success: true,
      quota: {
        plan:           user.plan,
        storageQuotaBytes: quota,
        storageUsedBytes:  used,
        percentUsed:    Math.min(100, Math.round((used / quota) * 100)),
        planExpiresAt:  user.planExpiresAt || null,
      },
      events: events.map(e => ({
        id:   e.id,
        name: e.name,
        plan: e.plan,
        storageUsedBytes:  e.storageUsedBytes  || 0,
        storageQuotaBytes: e.storageQuotaBytes || PLAN_QUOTAS.free,
        percentUsed: Math.min(100, Math.round(((e.storageUsedBytes || 0) / (e.storageQuotaBytes || PLAN_QUOTAS.free)) * 100)),
      }))
    });
  } catch (err) {
    console.error('Quota fetch error:', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /api/payments/create-checkout-session — Création d'une session de paiement Stripe
app.post('/api/payments/create-checkout-session', async (req, res) => {
  const { userId, eventId, plan } = req.body;
  const cycle = req.body.billingCycle || 'yearly';

  if (!plan) return res.status(400).json({ error: 'plan requis' });
  if (!userId && !eventId) return res.status(400).json({ error: 'userId ou eventId requis' });

  try {
    const db = getDB();
    
    // FETCH REAL PRICE FROM DB TO PREVENT FRONTEND MANIPULATION
    const planRow = await db.get('SELECT * FROM plans WHERE id = ?', plan);
    if (!planRow) return res.status(404).json({ error: 'Plan invalide' });
    
    const realAmount = isNaN(parseFloat(planRow.price_yearly)) && isNaN(parseFloat(planRow.price_monthly)) 
      ? 0 
      : (cycle === 'yearly' ? parseFloat(planRow.price_yearly) : parseFloat(planRow.price_monthly));
      
    if (realAmount <= 0) {
      return res.status(400).json({ error: 'Le montant doit être supérieur à 0 pour utiliser Stripe.' });
    }

    const quotaBytes = PLAN_QUOTAS[plan] || PLAN_QUOTAS.free;
    const isEvent = !!eventId;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'eur',
            product_data: {
              name: planRow.name || `Plan ${plan.toUpperCase()}`,
              description: isEvent ? 'Forfait de stockage événementiel' : `Abonnement ${cycle === 'yearly' ? 'annuel' : 'mensuel'} à Eyes of Memorie`,
            },
            unit_amount: Math.round(realAmount * 100), // Stripe requiert le montant en centimes
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${req.headers.origin}/premium?success=true`,
      cancel_url: `${req.headers.origin}/premium?canceled=true`,
      metadata: {
        userId: userId || '',
        eventId: eventId || '',
        plan: plan,
        billingCycle: cycle,
        quotaBytes: quotaBytes.toString(),
        realAmount: realAmount.toString(),
        isEvent: isEvent.toString()
      }
    });

    res.json({ success: true, url: session.url });
  } catch (err) {
    console.error('Checkout error:', err);
    res.status(500).json({ error: 'Erreur lors de la création de la session Stripe' });
  }
});

// POST /api/payments/unsubscribe — Résiliation de l'abonnement
app.post('/api/payments/unsubscribe', async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId requis' });

  try {
    const db = getDB();
    await db.run("UPDATE users SET plan = 'free', planExpiresAt = NULL WHERE id = ?", userId);
    res.json({ success: true, message: 'Désabonnement pris en compte. Votre compte est repassé au plan Gratuit (10 GB).' });
  } catch (err) {
    console.error('Unsubscribe error:', err);
    res.status(500).json({ error: 'Erreur lors de la résiliation.' });
  }
});

// POST /api/user/clear-storage — Vider l'espace de stockage
app.post('/api/user/clear-storage', async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId requis' });

  try {
    const db = getDB();
    const userEvents = await db.all('SELECT id FROM events WHERE creatorId = ?', userId);
    const eventIds = userEvents.map(e => e.id);

    for (const eventId of eventIds) {
      const photos = await db.all('SELECT path FROM photos WHERE eventId = ?', eventId);
      for (const p of photos) {
        const absolutePath = path.join(__dirname, p.path);
        await fs.unlink(absolutePath).catch(() => {});
      }
      await db.run('DELETE FROM photos WHERE eventId = ?', eventId);
      await db.run('UPDATE events SET storageUsedBytes = 0 WHERE id = ?', eventId);
    }

    await db.run('UPDATE users SET storageUsedBytes = 0 WHERE id = ?', userId);

    res.json({ success: true, message: 'Espace de stockage vidé avec succès. Toutes vos photos d\'événements ont été supprimées.' });
  } catch (err) {
    console.error('Clear storage error:', err);
    res.status(500).json({ error: 'Erreur lors de la suppression des photos.' });
  }
});

// POST /api/user/delete-account — Désinscription / Suppression de compte
app.post('/api/user/delete-account', async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId requis' });

  try {
    const db = getDB();

    // 1. Delete all event photos from disk
    const userEvents = await db.all('SELECT id FROM events WHERE creatorId = ?', userId);
    for (const event of userEvents) {
      const photos = await db.all('SELECT path FROM photos WHERE eventId = ?', event.id);
      for (const p of photos) {
        const absolutePath = path.join(__dirname, p.path);
        await fs.unlink(absolutePath).catch(() => {});
      }
    }

    // 2. Delete member selfies
    const userMemberships = await db.all('SELECT selfiePath FROM event_members WHERE userId = ?', userId);
    for (const m of userMemberships) {
      if (m.selfiePath) {
        const absolutePath = path.join(__dirname, m.selfiePath);
        await fs.unlink(absolutePath).catch(() => {});
      }
    }

    // Delete user selfie from users table
    const userRec = await db.get('SELECT selfiePath FROM users WHERE id = ?', userId);
    if (userRec && userRec.selfiePath) {
      const absolutePath = path.join(__dirname, userRec.selfiePath);
      await fs.unlink(absolutePath).catch(() => {});
    }

    // 3. Delete user record (cascading deletes events, memberships, subscriptions, photos, etc. from DB)
    await db.run('DELETE FROM users WHERE id = ?', userId);

    console.log(`[USER DELETED] User ID: ${userId} successfully deleted account.`);
    res.json({ success: true, message: 'Compte supprimé avec succès.' });
  } catch (err) {
    console.error('Delete account error:', err);
    res.status(500).json({ error: 'Erreur lors de la suppression du compte.' });
  }
});

// POST /api/admin/activate-plan — activer un plan pour un utilisateur (manuel)
app.post('/api/admin/activate-plan', checkSystemAdmin, async (req, res) => {

  const { userId, eventId, plan, expiresAt, amount, notes } = req.body;
  if (!plan) return res.status(400).json({ error: 'plan requis' });
  if (!userId && !eventId) return res.status(400).json({ error: 'userId ou eventId requis' });

  try {
    const db = getDB();
    const quotaBytes = PLAN_QUOTAS[plan] || PLAN_QUOTAS.free;
    const subId   = 'sub_' + Date.now();
    const now     = new Date().toISOString();
    const isEvent = !!eventId;

    if (isEvent) {
      await db.run(
        'UPDATE events SET plan = ? WHERE id = ?',
        plan, eventId
      );
    } else {
      await db.run(
        'UPDATE users SET plan = ?, planExpiresAt = ? WHERE id = ?',
        plan, expiresAt || null, userId
      );
    }

    await db.run(
      `INSERT INTO subscriptions (id, userId, type, plan, eventId, status, quotaBytes, createdAt, expiresAt, amount, notes)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?)`,
      subId, userId || null, isEvent ? 'event' : 'monthly', plan, eventId || null,
      quotaBytes, now, expiresAt || null, amount || null, notes || null
    );

    if (isEvent) {
      await recalculateEventQuota(db, eventId);
    } else if (userId) {
      const userEvents = await db.all('SELECT id FROM events WHERE creatorId = ?', userId);
      for (let ue of userEvents) {
        await recalculateEventQuota(db, ue.id);
      }
    }

    // Admin notification
    const notifId = 'notif_' + Date.now();
    const message = isEvent
      ? `Nouveau paiement événement : plan ${plan} pour event ${eventId}${amount ? ` — ${amount}€` : ''}`
      : `Nouveau abonnement : plan ${plan} pour user ${userId}${amount ? ` — ${amount}€` : ''}`;

    await db.run(
      `INSERT INTO admin_notifications (id, type, userId, eventId, plan, amount, message, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      notifId,
      isEvent ? 'new_event_payment' : 'new_subscription',
      userId || null, eventId || null, plan, amount || null, message, now
    );

    console.log(`[PREMIUM] ${message}`);

    res.json({ success: true, subscriptionId: subId, quotaBytes, message });
  } catch (err) {
    console.error('Activate plan error:', err);
    res.status(500).json({ error: 'Erreur lors de l\'activation du plan' });
  }
});

// GET /api/plans — obtenir les plans et tarifs
app.get('/api/plans', async (req, res) => {
  try {
    const db = getDB();
    const plans = await db.all('SELECT * FROM plans');
    const parsedPlans = plans.map(p => ({
      ...p,
      features: p.features ? JSON.parse(p.features) : []
    }));
    res.json({ success: true, plans: parsedPlans });
  } catch (err) {
    console.error('Error fetching plans:', err);
    res.status(500).json({ error: 'Erreur lors de la récupération des plans' });
  }
});

// POST /api/admin/plans/update — modifier les plans et tarifs
app.post('/api/admin/plans/update', checkSystemAdmin, async (req, res) => {
  const { plans } = req.body;
  if (!Array.isArray(plans)) return res.status(400).json({ error: 'Format invalide, plans requis sous forme de tableau' });

  try {
    const db = getDB();
    for (const p of plans) {
      await db.run(
        `UPDATE plans 
         SET name = ?, price_monthly = ?, price_yearly = ?, quota_gb = ?, period = ?, features = ?
         WHERE id = ?`,
        p.name, p.price_monthly, p.price_yearly, p.quota_gb, p.period, JSON.stringify(p.features), p.id
      );
    }
    await refreshCachedQuotas();
    res.json({ success: true, message: 'Plans mis à jour avec succès et cache rechargé.' });
  } catch (err) {
    console.error('Update plans error:', err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour des plans' });
  }
});

// GET /api/admin/users — liste de tous les utilisateurs pour l'administrateur
app.get('/api/admin/users', checkSystemAdmin, async (req, res) => {
  try {
    const db = getDB();
    const users = await db.all('SELECT id, username, email, role, plan, planExpiresAt, storageUsedBytes FROM users ORDER BY username ASC');
    res.json({ success: true, users });
  } catch (err) {
    console.error('Error listing admin users:', err);
    res.status(500).json({ error: 'Erreur serveur lors de la récupération des utilisateurs' });
  }
});

// POST /api/admin/users/:userId/change-plan — changer le plan d'un utilisateur
app.post('/api/admin/users/:userId/change-plan', checkSystemAdmin, async (req, res) => {
  const { userId } = req.params;
  const { plan } = req.body; // 'free' | 'starter' | 'pro'
  if (!['free', 'starter', 'pro'].includes(plan)) {
    return res.status(400).json({ error: 'Plan invalide' });
  }

  try {
    const db = getDB();
    const expiresAt = plan === 'free' ? null : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    await db.run('UPDATE users SET plan = ?, planExpiresAt = ? WHERE id = ?', plan, expiresAt, userId);

    // Add subscription record
    const quotaBytes = PLAN_QUOTAS[plan] || PLAN_QUOTAS.free;
    const subId = 'sub_' + Date.now();
    await db.run(
      `INSERT INTO subscriptions (id, userId, type, plan, status, quotaBytes, createdAt, expiresAt, amount, notes)
       VALUES (?, ?, 'admin_upgrade', ?, 'active', ?, ?, ?, 0.0, 'Plan modifié manuellement par ladmin')`,
      subId, userId, plan, quotaBytes, new Date().toISOString(), expiresAt
    );

    // Notify admin
    const notifId = 'notif_' + Date.now();
    const msg = `Plan de l'utilisateur "${userId}" changé manuellement vers le plan "${plan}" par l'administrateur.`;
    await db.run(
      `INSERT INTO admin_notifications (id, type, userId, plan, message, createdAt)
       VALUES (?, 'admin_action', ?, ?, ?, ?)`,
      notifId, userId, plan, msg, new Date().toISOString()
    );

    res.json({ success: true, message: `Utilisateur mis à jour vers le plan ${plan}` });
  } catch (err) {
    console.error('Error updating user plan manually:', err);
    res.status(500).json({ error: 'Erreur serveur lors de la mise à jour du plan de l\'utilisateur.' });
  }
});

// GET /api/admin/notifications — notifications admin non lues
app.get('/api/admin/notifications', checkSystemAdmin, async (req, res) => {

  try {
    const db = getDB();
    const notifications = await db.all(
      'SELECT * FROM admin_notifications ORDER BY createdAt DESC LIMIT 100'
    );
    const unreadCount = notifications.filter(n => !n.isRead).length;
    res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// POST /api/admin/notifications/read — marquer comme lues
app.post('/api/admin/notifications/read', checkSystemAdmin, async (req, res) => {

  const { ids } = req.body; // array of ids, or 'all'
  try {
    const db = getDB();
    if (ids === 'all') {
      await db.run('UPDATE admin_notifications SET isRead = 1');
    } else if (Array.isArray(ids)) {
      for (const id of ids) {
        await db.run('UPDATE admin_notifications SET isRead = 1 WHERE id = ?', id);
      }
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Serve static assets in production (Vite build output)
const DIST_DIR = path.join(__dirname, '../dist');
if (existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/.*/, (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT} (from environment: PORT=${process.env.PORT || 'not set, using default 5000'})`);
});
