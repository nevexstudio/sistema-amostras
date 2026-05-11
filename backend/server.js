require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const path    = require('path');

// ─── Validação antecipada de configuração crítica ──────────────────────────────
const isProd = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || '';
if (isProd && JWT_SECRET.length < 32) {
  console.error('❌ FATAL: JWT_SECRET deve ter pelo menos 32 caracteres em produção.');
  console.error('   Defina uma string longa e aleatória em JWT_SECRET antes de iniciar.');
  process.exit(1);
}
if (!JWT_SECRET) {
  console.warn('⚠ JWT_SECRET não definido — usando valor inseguro. Defina a variável de ambiente.');
}

const { iniciarJob } = require('./src/jobs/alertaDevolucaoJob');
iniciarJob();

const app  = express();
const PORT = process.env.PORT || 3001;

// ─── CORS ─────────────────────────────────────────────────────────────────────
const rawOrigins = process.env.CORS_ORIGIN || '';
const allowedOrigins = rawOrigins
  ? rawOrigins.split(',').map(o => o.trim()).filter(Boolean)
  : ['http://localhost:8090', 'http://localhost:5173', 'http://localhost:3000'];

app.use(cors({
  origin: (origin, cb) => {
    // Permite requests sem origin (health checks, CLI tools, mobile apps)
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes(origin)) return cb(null, true);
    console.warn(`[security] 🚫 CORS bloqueado: ${origin}`);
    cb(Object.assign(new Error('Origem não permitida pelo CORS'), { status: 403 }));
  },
  credentials: true,
}));

// ─── Helmet — headers de segurança ────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false,     // API pura; CSP não se aplica aqui
  crossOriginEmbedderPolicy: false, // Permite carregar imagens do backend no frontend
}));

// Permite que o frontend carregue as imagens servidas pelo backend
app.use('/uploads', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});

// ─── Body parsers ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ─── Serve uploads ────────────────────────────────────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  // Não listar diretórios
  index: false,
  dotfiles: 'deny',
}));

// ─── Request logger ───────────────────────────────────────────────────────────
app.use((req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} | ip=${req.ip}`);
  }
  next();
});

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/auth',          require('./src/routes/auth'));
app.use('/amostras',      require('./src/routes/amostras'));
app.use('/apresentacoes', require('./src/routes/apresentacoes'));
app.use('/relatorios',    require('./src/routes/relatorios'));
app.use('/dashboard',     require('./src/routes/dashboard'));
app.use('/perfil',        require('./src/routes/perfil'));

// ─── Health ───────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

// ─── Global error handler (nunca expõe stack trace em produção) ───────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (isProd) {
    console.error(`[ERROR] ${req.method} ${req.path} | status=${status} | ${err.message}`);
    res.status(status).json({ error: status < 500 ? err.message : 'Erro interno do servidor' });
  } else {
    console.error('[ERROR]', err.stack || err.message);
    res.status(status).json({ error: err.message || 'Erro interno do servidor' });
  }
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 Servidor rodando na porta ${PORT}`);
  console.log(`   Env:          ${process.env.NODE_ENV || 'development'}`);
  console.log(`   CORS origins: ${allowedOrigins.join(', ')}`);
  console.log(`   JWT_SECRET:   ${JWT_SECRET.length} chars\n`);
});
