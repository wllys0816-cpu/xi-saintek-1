import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { createClient } from '@supabase/supabase-js';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_FILE = path.join(__dirname, 'data', 'kelas.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const HASH_FILE = path.join(__dirname, 'data', 'admin.hash');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 jam

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

/* ============ SUPABASE CLOUD STORAGE (opsional, untuk deploy 24/7) ============ */
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_KEY || '';
const supabase = (SUPABASE_URL && SUPABASE_KEY)
  ? createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;
const PHOTOS_BUCKET = 'photos';

/* ============ SECURITY HEADERS (helmet) ============ */
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'", 'https:'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));

app.use(express.json({ limit: '100kb' }));

/* ============ RATE LIMITING (anti brute-force) ============ */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak percobaan login. Coba lagi 15 menit lagi.' }
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Terlalu banyak permintaan. Coba lagi nanti.' }
});

app.use('/api/', apiLimiter);
app.use('/api/login', loginLimiter);

/* ============ ADMIN PASSWORD (hashed) ============ */
function getPasswordHash() {
  if (fs.existsSync(HASH_FILE)) return fs.readFileSync(HASH_FILE, 'utf-8').trim();
  const hash = bcrypt.hashSync(ADMIN_PASSWORD, 12);
  fs.writeFileSync(HASH_FILE, hash, 'utf-8');
  return hash;
}

async function verifyPassword(password) {
  const hash = getPasswordHash();
  return bcrypt.compareSync(String(password || ''), hash);
}

/* ============ SESSIONS (token dengan expiry) ============ */
const sessions = new Map();

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

function pruneSessions() {
  const now = Date.now();
  for (const [token, createdAt] of sessions) {
    if (now - createdAt > SESSION_TTL_MS) sessions.delete(token);
  }
}

setInterval(pruneSessions, 1000 * 60 * 30);

/* ============ DATA STORE (lokal / Supabase) ============ */
async function loadData() {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('site_data')
        .select('data')
        .eq('id', 1)
        .single();
      if (error) throw error;
      if (data?.data) return data.data;
    } catch (e) {
      console.error('Supabase load gagal:', e.message);
    }
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
  } catch {
    return null;
  }
}

async function saveData(data) {
  if (supabase) {
    const { error } = await supabase
      .from('site_data')
      .upsert({ id: 1, data });
    if (error) console.error('Supabase save gagal:', error.message);
    return;
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

/* ============ PHOTO STORE (lokal / Supabase) ============ */
function ensureLocalUploadDir() {
  if (!supabase && !fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

async function storePhotoFile(filename, buffer, contentType) {
  if (supabase) {
    const { error } = await supabase.storage
      .from(PHOTOS_BUCKET)
      .upload(filename, buffer, { contentType, upsert: false });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from(PHOTOS_BUCKET).getPublicUrl(filename);
    return { url: data.publicUrl, stored: true };
  }
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
  return { url: `/uploads/${filename}`, stored: false };
}

async function deletePhotoFile(filename) {
  if (supabase) {
    try {
      await supabase.storage.from(PHOTOS_BUCKET).remove([filename]);
    } catch (e) { console.error('Supabase hapus foto gagal:', e.message); }
    return;
  }
  const fpath = path.join(UPLOAD_DIR, filename);
  if (fs.existsSync(fpath)) fs.unlinkSync(fpath);
}

/* ============ FILE UPLOAD SECURITY ============ */
const storage = multer.memoryStorage();

const MAGIC_BYTES = {
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/png': [0x89, 0x50, 0x4e, 0x47],
  'image/webp': [0x52, 0x49, 0x46, 0x46],
  'image/gif': [0x47, 0x49, 0x46, 0x38]
};

function verifyMagicBytes(buffer, mimetype) {
  const magic = MAGIC_BYTES[mimetype];
  if (!magic) return false;
  for (let i = 0; i < magic.length; i++) {
    if (buffer[i] !== magic[i]) return false;
  }
  return true;
}

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (Object.keys(MAGIC_BYTES).includes(file.mimetype)) cb(null, true);
    else cb(new Error('Format foto tidak didukung (JPG/PNG/WebP/GIF).'));
  }
});

/* ============ AUTH MIDDLEWARE ============ */
function requireAdmin(req, res, next) {
  const token = req.headers['authorization'] || '';
  const createdAt = sessions.get(token);
  if (!createdAt) return res.status(401).json({ error: 'Sesi berakhir. Silakan login ulang.' });
  if (Date.now() - createdAt > SESSION_TTL_MS) {
    sessions.delete(token);
    return res.status(401).json({ error: 'Sesi berakhir. Silakan login ulang.' });
  }
  return next();
}

/* ============ ROUTES ============ */
ensureLocalUploadDir();
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/data', async (req, res) => {
  const data = await loadData();
  if (!data) return res.status(500).json({ error: 'Data tidak ditemukan.' });
  res.json(data);
});

app.get('/api/photos', async (req, res) => {
  const data = await loadData();
  res.json({ photos: data.photos || [] });
});

app.post('/api/login', async (req, res) => {
  const { password } = req.body || {};
  if (typeof password !== 'string' || password.length > 100) {
    return res.status(400).json({ error: 'Input tidak valid.' });
  }
  if (await verifyPassword(password)) {
    const token = generateToken();
    sessions.set(token, Date.now());
    return res.json({ token });
  }
  return res.status(401).json({ error: 'Password salah.' });
});

app.post('/api/logout', (req, res) => {
  sessions.delete(req.headers['authorization'] || '');
  res.json({ ok: true });
});

app.post('/api/upload', requireAdmin, upload.single('photo'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Tidak ada file yang diunggah.' });

  if (!verifyMagicBytes(req.file.buffer, req.file.mimetype)) {
    return res.status(400).json({ error: 'File bukan gambar yang valid.' });
  }

  const caption = String(req.body.caption || '').trim().slice(0, 120);
  const ext = path.extname(req.file.originalname).toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}.${ext}`;

  try {
    const { url } = await storePhotoFile(filename, req.file.buffer, req.file.mimetype);
    const data = await loadData();
    const photo = {
      id: crypto.randomUUID(),
      url,
      caption,
      uploadedAt: new Date().toISOString()
    };
    data.photos = data.photos || [];
    data.photos.unshift(photo);
    await saveData(data);
    res.json({ ok: true, photo });
  } catch (e) {
    res.status(500).json({ error: 'Gagal menyimpan foto: ' + e.message });
  }
});

app.delete('/api/photos/:id', requireAdmin, async (req, res) => {
  const data = await loadData();
  const idx = (data.photos || []).findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Foto tidak ditemukan.' });

  const [photo] = data.photos.splice(idx, 1);
  const fname = path.basename(photo.url.startsWith('http') ? new URL(photo.url).pathname : photo.url);

  await deletePhotoFile(fname);
  await saveData(data);
  res.json({ ok: true });
});

/* ============ DATA UPDATE (dengan validasi) ============ */
function deepMerge(target, source) {
  if (Array.isArray(source)) return source;
  if (source && typeof source === 'object') {
    const out = { ...target };
    for (const k of Object.keys(source)) {
      out[k] = deepMerge(target?.[k], source[k]);
    }
    return out;
  }
  return source;
}

function sanitizeText(value) {
  if (typeof value !== 'string') return value;
  return value.replace(/[<>]/g, '').trim().slice(0, 500);
}

function sanitizeObject(obj) {
  if (Array.isArray(obj)) return obj.map(sanitizeObject);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const k of Object.keys(obj)) out[k] = sanitizeObject(obj[k]);
    return out;
  }
  if (typeof obj === 'string') return sanitizeText(obj);
  return obj;
}

app.put('/api/data', requireAdmin, async (req, res) => {
  const data = await loadData();
  const allowed = ['classInfo', 'jadwalPelajaran', 'jadwalPiket', 'anggota', 'struktur'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) data[key] = deepMerge(data[key], sanitizeObject(req.body[key]));
  }
  await saveData(data);
  res.json({ ok: true, data });
});

/* ============ BACKUP & RESTORE ============ */
app.get('/api/backup', requireAdmin, async (req, res) => {
  const data = await loadData();
  if (!data) return res.status(500).json({ error: 'Data tidak ditemukan.' });
  res.setHeader('Content-Disposition', `attachment; filename="xi-saintek-1-backup-${Date.now()}.json"`);
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(data, null, 2));
});

app.post('/api/restore', requireAdmin, async (req, res) => {
  const backup = req.body?.data;
  if (!backup || typeof backup !== 'object') {
    return res.status(400).json({ error: 'File backup tidak valid.' });
  }
  const required = ['classInfo', 'jadwalPelajaran', 'jadwalPiket', 'anggota', 'struktur'];
  for (const key of required) {
    if (backup[key] === undefined) return res.status(400).json({ error: `Backup tidak lengkap (kurang: ${key}).` });
  }
  await saveData(sanitizeObject(backup));
  res.json({ ok: true });
});

/* ============ START ============ */
app.listen(PORT, () => {
  console.log(`\n  XI SAINTEK 1 berjalan di: http://localhost:${PORT}`);
  console.log(`  Mode penyimpanan: ${supabase ? 'Supabase Cloud ☁️ (permanen)' : 'Lokal (filesystem)'}`);
  console.log(`  Keamanan: helmet ✓ rate-limit ✓ bcrypt hash ✓ session 12 jam ✓\n`);
});
