const multer = require('multer');
const path   = require('path');
const fs     = require('fs');

// Extensões e MIMEs permitidos (dupla validação: ext + mimetype)
const IMG_EXTS  = ['.jpg', '.jpeg', '.png', '.webp'];
const DOC_EXTS  = ['.pdf', '.doc', '.docx', '.xls', '.xlsx'];

const IMG_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const DOC_MIMES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

// Extensões explicitamente bloqueadas (executáveis e scripts)
const BLOCKED_EXTS = ['.js', '.ts', '.sh', '.bash', '.exe', '.bat', '.cmd', '.php',
  '.py', '.rb', '.html', '.htm', '.xml', '.svg', '.jar', '.msi', '.dll'];

function safeFilename(originalname) {
  const ext = path.extname(originalname).toLowerCase();
  const uid = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return uid + ext;
}

// ─── Upload de amostras ───────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subdir = file.fieldname === 'foto' ? 'amostras' : 'fichas';
    const dir = path.join(__dirname, '../../uploads', subdir);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => cb(null, safeFilename(file.originalname)),
});

const fileFilter = (req, file, cb) => {
  const ext  = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype;

  if (BLOCKED_EXTS.includes(ext)) {
    console.warn(`[upload] ❌ Extensão bloqueada: ${file.originalname} (${mime})`);
    return cb(new Error(`Extensão não permitida: ${ext}`), false);
  }

  if (file.fieldname === 'foto') {
    if (IMG_EXTS.includes(ext) && IMG_MIMES.includes(mime)) return cb(null, true);
  }
  if (file.fieldname === 'ficha_tecnica') {
    if (DOC_EXTS.includes(ext) && DOC_MIMES.includes(mime)) return cb(null, true);
  }

  console.warn(`[upload] ❌ Tipo rejeitado: ${file.originalname} (${mime}) campo=${file.fieldname}`);
  cb(new Error(`Tipo de arquivo não permitido: ${ext}`), false);
};

const uploadAmostra = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 2 }, // 10 MB
}).fields([
  { name: 'foto',         maxCount: 1 },
  { name: 'ficha_tecnica', maxCount: 1 },
]);

function handleUpload(req, res, next) {
  uploadAmostra(req, res, (err) => {
    if (err instanceof multer.MulterError) return res.status(400).json({ error: `Upload: ${err.message}` });
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}

function deleteUpload(relativePath) {
  if (!relativePath) return;
  try {
    // Previne path traversal
    const base = path.join(__dirname, '../../uploads');
    const abs  = path.resolve(base, path.basename(relativePath));
    if (abs.startsWith(base) && fs.existsSync(abs)) fs.unlinkSync(abs);
  } catch (_) {}
}

// ─── Upload de perfil ─────────────────────────────────────────────────────────
const storageProfile = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(__dirname, '../../uploads/perfis');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => cb(null, safeFilename(file.originalname)),
});

const uploadProfile = multer({
  storage: storageProfile,
  fileFilter: (_req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const mime = file.mimetype;
    if (BLOCKED_EXTS.includes(ext)) {
      console.warn(`[upload] ❌ Extensão bloqueada (perfil): ${file.originalname}`);
      return cb(new Error(`Extensão não permitida: ${ext}`), false);
    }
    if (IMG_EXTS.includes(ext) && IMG_MIMES.includes(mime)) return cb(null, true);
    console.warn(`[upload] ❌ Tipo rejeitado (perfil): ${file.originalname} (${mime})`);
    cb(new Error(`Tipo de arquivo não permitido: ${ext}`), false);
  },
  limits: { fileSize: 5 * 1024 * 1024, files: 2 }, // 5 MB
}).fields([
  { name: 'foto_perfil', maxCount: 1 },
  { name: 'banner',      maxCount: 1 },
]);

function handleProfileUpload(req, res, next) {
  uploadProfile(req, res, (err) => {
    if (err instanceof multer.MulterError) return res.status(400).json({ error: `Upload: ${err.message}` });
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}

module.exports = { handleUpload, deleteUpload, handleProfileUpload };
