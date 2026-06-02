import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import { initDB, getDB, hashPassword, verifyPassword } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS and JSON parsing (increase limit for base64 uploads)
app.use(cors());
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

// Initialize Database
await initDB();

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
const upload = multer({ storage });

/**
 * -------------------------------------------------------------
 * ROUTES D'AUTHENTIFICATION (COMPTES UTILISATEURS SANS PHOTOS)
 * -------------------------------------------------------------
 */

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

    res.json({
      success: true,
      user: { id: userId, username: trimmedUsername, email: email || '' }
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
    
    // Select user case-insensitively and trimmed
    const user = await db.get(
      'SELECT * FROM users WHERE TRIM(LOWER(username)) = ?',
      trimmedUsername.toLowerCase()
    );

    if (user && verifyPassword(password, user.password)) {
      console.log(`[Login Success] Matched user: "${user.username}"`);
      return res.json({
        success: true,
        user: { id: user.id, username: user.username, email: user.email }
      });
    }

    console.log('[Login Failed] No match found or password incorrect');
    res.status(400).json({ error: 'Nom d\'utilisateur ou mot de passe incorrect' });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Erreur lors de la connexion' });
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
  const { name, type, date, creatorId } = req.body;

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

    await db.run(
      'INSERT INTO events (id, name, type, date, code, creatorId, contributorCode) VALUES (?, ?, ?, ?, ?, ?, ?)',
      eventId, name, eventType, eventDate, code, creatorId, contributorCode
    );

    // Auto register the creator as a member and contributor
    await db.run(
      'INSERT INTO event_members (eventId, userId, name, role, bio, isContributor, descriptor, selfiePath) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      eventId, creatorId, 'Organisateur', 'Créateur', 'Créateur de l\'événement', 1, null, null
    );

    res.json({
      success: true,
      event: { id: eventId, name, type: eventType, date: eventDate, code, creatorId, contributorCode }
    });
  } catch (error) {
    console.error('Error creating event:', error);
    res.status(500).json({ error: 'Erreur lors de la création de l\'événement' });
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

    // Pre-add member as "pending" face/profile config
    await db.run(
      'INSERT INTO event_members (eventId, userId, name, role, bio, isContributor, descriptor, selfiePath) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      event.id, userId, '', '', '', 0, null, null
    );

    res.json({
      success: true,
      event,
      alreadyMember: false,
      configured: false
    });
  } catch (error) {
    console.error('Join event error:', error);
    res.status(500).json({ error: 'Erreur lors du ralliement de l\'événement' });
  }
});

// 6. Configurer Profil & Photo de l'invité pour un Événement
app.post('/api/events/join/config', async (req, res) => {
  const { eventId, userId, name, role, bio, selfie, descriptor, code } = req.body;

  if (!eventId || !userId || !name || !descriptor || !selfie) {
    return res.status(400).json({ error: 'Paramètres requis manquants pour la configuration' });
  }

  try {
    const db = getDB();
    const event = await db.get('SELECT * FROM events WHERE id = ?', eventId);
    if (!event) {
      return res.status(404).json({ error: 'Événement introuvable' });
    }

    // Verify if face is already registered in this event specifically
    const eventMembers = await db.all('SELECT * FROM event_members WHERE eventId = ? AND userId != ? AND descriptor IS NOT NULL', eventId, userId);
    
    for (const m of eventMembers) {
      const storedDescriptor = JSON.parse(m.descriptor);
      const distance = calculateDistance(storedDescriptor, descriptor);
      if (distance < 0.45) {
        return res.status(400).json({ error: 'Ce visage est déjà enregistré dans cet événement sous le nom de ' + m.name });
      }
    }

    // Save base64 selfie
    const base64Data = selfie.replace(/^data:image\/\w+;base64,/, '');
    const extension = selfie.split(';')[0].split('/')[1] || 'jpg';
    const fileName = `${userId}_${eventId}.${extension}`;
    const filePath = path.join(SELFIES_DIR, fileName);

    await fs.writeFile(filePath, base64Data, { encoding: 'base64' });

    // Check if contributor code matches event contributor code
    const isContributor = code && code.trim().toUpperCase() === event.contributorCode.toUpperCase();

    // Check if member exists
    const existingMember = await db.get('SELECT 1 FROM event_members WHERE eventId = ? AND userId = ?', eventId, userId);
    
    const descriptorStr = JSON.stringify(descriptor);
    const selfiePath = `/uploads/selfies/${fileName}`;
    const memberRole = role || 'Invité';
    const memberBio = bio || '';
    const contributorStatus = isContributor || (event.creatorId === userId) ? 1 : 0;

    if (existingMember) {
      await db.run(
        `UPDATE event_members 
         SET name = ?, role = ?, bio = ?, isContributor = ?, descriptor = ?, selfiePath = ? 
         WHERE eventId = ? AND userId = ?`,
        name, memberRole, memberBio, contributorStatus, descriptorStr, selfiePath, eventId, userId
      );
    } else {
      await db.run(
        `INSERT INTO event_members (eventId, userId, name, role, bio, isContributor, descriptor, selfiePath) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        eventId, userId, name, memberRole, memberBio, contributorStatus, descriptorStr, selfiePath
      );
    }

    res.json({
      success: true,
      member: {
        eventId,
        userId,
        name,
        role: memberRole,
        bio: memberBio,
        isContributor: contributorStatus === 1,
        selfiePath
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
    const members = await db.all('SELECT * FROM event_members WHERE eventId = ? AND descriptor IS NOT NULL', eventId);

    const formattedMembers = members.map(m => ({
      userId: m.userId,
      name: m.name,
      role: m.role,
      bio: m.bio,
      selfiePath: m.selfiePath,
      isContributor: m.isContributor === 1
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

  if (!filePath || !filename) {
    return res.status(400).json({ error: 'filePath et filename requis' });
  }

  try {
    const normalizedPath = path.normalize(filePath).replace(/^(\.\.(\/|\\|$))+/, '');
    const absolutePath = path.join(__dirname, normalizedPath);

    if (!absolutePath.startsWith(UPLOADS_DIR)) {
      return res.status(403).json({ error: 'Accès interdit' });
    }

    if (existsSync(absolutePath)) {
      res.download(absolutePath, filename);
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
  const { eventId, uploaderId, uploaderName, faces } = req.body;

  if (!req.file || !eventId) {
    return res.status(400).json({ error: 'Fichier image et eventId requis' });
  }

  try {
    const parsedFaces = faces ? JSON.parse(faces) : [];
    const db = getDB();

    const photoId = 'photo_' + Date.now() + '_' + Math.round(Math.random() * 1000);
    const filename = req.file.filename;
    const filePath = `/uploads/events/${req.file.filename}`;
    const uploadedBy = uploaderId || 'admin';
    const nameUploader = uploaderName || 'Organisateur';
    const uploadedAt = new Date().toISOString();
    const facesStr = JSON.stringify(parsedFaces);

    await db.run(
      `INSERT INTO photos (id, eventId, filename, path, uploadedBy, uploaderName, uploadedAt, faces) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      photoId, eventId, filename, filePath, uploadedBy, nameUploader, uploadedAt, facesStr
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
        faces: parsedFaces
      }
    });
  } catch (error) {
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
    if (!member || !member.descriptor) {
      return res.status(404).json({ error: 'Profil de membre non configuré pour cet événement' });
    }

    const memberDescriptor = JSON.parse(member.descriptor);
    const matchingPhotos = [];
    const threshold = 0.45; // Stricter matching threshold

    // Filter event photos
    const eventPhotos = await db.all('SELECT * FROM photos WHERE eventId = ?', eventId);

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
    
    // Filter members of this event with registered face descriptors
    const eventMembers = await db.all('SELECT * FROM event_members WHERE eventId = ? AND descriptor IS NOT NULL', eventId);
    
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

// Serve static assets in production (Vite build output)
const DIST_DIR = path.join(__dirname, '../dist');
if (existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
