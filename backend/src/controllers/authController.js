const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const https  = require('https');
const db     = require('../database/db');

// ─── Helpers de validação ─────────────────────────────────────────────────────
const EMAIL_RE  = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SENHA_RE  = {
  minLen:   (s) => s.length >= 8,
  maiuscula:(s) => /[A-Z]/.test(s),
  minuscula:(s) => /[a-z]/.test(s),
  numero:   (s) => /[0-9]/.test(s),
  simbolo:  (s) => /[^A-Za-z0-9]/.test(s),
};

function validarSenhaForte(senha) {
  if (!SENHA_RE.minLen(senha))    return 'A senha deve ter no mínimo 8 caracteres';
  if (!SENHA_RE.maiuscula(senha) || !SENHA_RE.minuscula(senha) ||
      !SENHA_RE.numero(senha)    || !SENHA_RE.simbolo(senha)) {
    return 'A senha precisa conter letra maiúscula, minúscula, número e símbolo';
  }
  return null;
}

// ─── Cache de chaves JWKS da Microsoft (TTL 10 minutos) ───────────────────────
let jwksCache = { keys: null, fetchedAt: 0 };

async function getMsJwks() {
  const now = Date.now();
  if (jwksCache.keys && now - jwksCache.fetchedAt < 600000) return jwksCache.keys;
  return new Promise((resolve, reject) => {
    https.get('https://login.microsoftonline.com/common/discovery/v2.0/keys', (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          jwksCache = { keys: parsed.keys, fetchedAt: Date.now() };
          resolve(parsed.keys);
        } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

function rsaPublicKeyFromJwk(jwk) {
  const { createPublicKey } = require('crypto');
  const key = createPublicKey({ key: jwk, format: 'jwk' });
  return key.export({ type: 'spki', format: 'pem' });
}

async function getMsSigningKey(kid) {
  const keys = await getMsJwks();
  const key = keys.find(k => k.kid === kid);
  if (!key) throw new Error(`Chave Microsoft não encontrada: ${kid}`);
  return rsaPublicKeyFromJwk(key);
}

// ─── LOGIN ────────────────────────────────────────────────────────────────────
const login = (req, res) => {
  const { email, senha } = req.body;
  if (!email || !senha) return res.status(400).json({ error: 'Email e senha são obrigatórios' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Email inválido' });
  if (typeof senha !== 'string' || senha.length > 128) return res.status(400).json({ error: 'Senha inválida' });

  const emailNorm = email.toLowerCase().trim();
  const usuario = db.prepare('SELECT * FROM usuarios WHERE email = ? AND ativo = 1').get(emailNorm);

  if (!usuario || !bcrypt.compareSync(senha, usuario.senha)) {
    console.warn(`[security] ⚠ Login falho | email=${emailNorm} | ip=${req.ip}`);
    return res.status(401).json({ error: 'Credenciais inválidas' });
  }

  const precisaTrocar = usuario.provider !== 'microsoft' && !!usuario.precisa_trocar_senha;

  const token = jwt.sign(
    { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );

  console.log(`[security] ✅ Login | email=${emailNorm} | perfil=${usuario.perfil} | ip=${req.ip}`);

  res.json({
    token,
    usuario: {
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      perfil: usuario.perfil,
      provider: usuario.provider || 'local',
      precisa_trocar_senha: precisaTrocar,
    },
  });
};

// ─── LISTAR USUÁRIOS ──────────────────────────────────────────────────────────
const listarUsuarios = (_req, res) => {
  const usuarios = db.prepare(
    'SELECT id, nome, email, perfil, ativo, created_at FROM usuarios ORDER BY nome'
  ).all();
  res.json(usuarios);
};

// ─── CRIAR USUÁRIO ────────────────────────────────────────────────────────────
const criarUsuario = (req, res) => {
  const { nome, email, senha, perfil } = req.body;

  if (!nome || !email || !senha) return res.status(400).json({ error: 'Campos obrigatórios: nome, email, senha' });
  if (typeof nome !== 'string' || nome.trim().length > 100) return res.status(400).json({ error: 'Nome inválido' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Email inválido' });
  if (typeof senha !== 'string') return res.status(400).json({ error: 'Senha inválida' });

  const perfilValido = ['admin', 'consultor', 'executivo'].includes(perfil) ? perfil : 'consultor';
  const hash = bcrypt.hashSync(senha, 10);

  try {
    const result = db.prepare(
      'INSERT INTO usuarios (nome, email, senha, perfil, precisa_trocar_senha) VALUES (?, ?, ?, ?, 1)'
    ).run(nome.trim(), email.toLowerCase().trim(), hash, perfilValido);

    console.log(`[security] ✅ Usuário criado | email=${email} | perfil=${perfilValido} | by=${req.user.email}`);
    res.status(201).json({ id: result.lastInsertRowid, nome: nome.trim(), email: email.toLowerCase().trim(), perfil: perfilValido });
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email já cadastrado' });
    console.error('[authController] criarUsuario:', err.message);
    res.status(500).json({ error: 'Erro ao criar usuário' });
  }
};

// ─── ATUALIZAR SENHA (troca voluntária) ───────────────────────────────────────
const atualizarSenha = (req, res) => {
  const { senha_atual, nova_senha } = req.body;
  if (!senha_atual || !nova_senha) return res.status(400).json({ error: 'Campos obrigatórios: senha_atual, nova_senha' });

  const usuario = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.user.id);
  if (!usuario) return res.status(404).json({ error: 'Usuário não encontrado' });

  if (usuario.provider === 'microsoft') {
    return res.status(400).json({ error: 'Usuários Microsoft não possuem senha local para alterar' });
  }

  if (!bcrypt.compareSync(senha_atual, usuario.senha)) {
    console.warn(`[security] ⚠ Tentativa de troca de senha com senha atual incorreta | user=${req.user.email}`);
    return res.status(400).json({ error: 'Senha atual incorreta' });
  }

  const erroSenha = validarSenhaForte(nova_senha);
  if (erroSenha) return res.status(400).json({ error: erroSenha });

  if (bcrypt.compareSync(nova_senha, usuario.senha)) {
    return res.status(400).json({ error: 'A nova senha não pode ser igual à senha atual' });
  }

  const hash = bcrypt.hashSync(nova_senha, 10);
  const agora = new Date().toISOString().replace('T', ' ').slice(0, 19);
  db.prepare('UPDATE usuarios SET senha = ?, senha_alterada_em = ? WHERE id = ?').run(hash, agora, req.user.id);
  console.log(`[security] ✅ Senha alterada | user=${req.user.email}`);
  res.json({ message: 'Senha atualizada com sucesso' });
};

// ─── LOGIN MICROSOFT ──────────────────────────────────────────────────────────
const microsoftLogin = async (req, res) => {
  const { idToken } = req.body;
  if (!idToken) return res.status(400).json({ error: 'idToken obrigatório' });

  if (!process.env.MICROSOFT_CLIENT_ID) {
    return res.status(501).json({ error: 'Login com Microsoft não está configurado no servidor' });
  }

  try {
    const header    = JSON.parse(Buffer.from(idToken.split('.')[0], 'base64url').toString());
    const publicKey = await getMsSigningKey(header.kid);

    const decoded = jwt.verify(idToken, publicKey, {
      audience: process.env.MICROSOFT_CLIENT_ID,
      algorithms: ['RS256'],
    });

    const email      = (decoded.email || decoded.preferred_username || '').toLowerCase().trim();
    const nome       = decoded.name || email;
    const microsoftId = decoded.oid || decoded.sub;

    if (!email) return res.status(400).json({ error: 'Email não encontrado no token Microsoft' });

    let usuario = db.prepare('SELECT * FROM usuarios WHERE email = ?').get(email);

    if (!usuario) {
      const result = db.prepare(
        'INSERT INTO usuarios (nome, email, senha, perfil, ativo, provider, microsoft_id) VALUES (?,?,?,?,?,?,?)'
      ).run(nome, email, '', 'consultor', 1, 'microsoft', microsoftId);
      usuario = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(result.lastInsertRowid);
      console.log(`[security] ✅ Microsoft Auth — novo usuário criado: ${email}`);
    } else {
      if (!usuario.microsoft_id) {
        db.prepare('UPDATE usuarios SET microsoft_id = ? WHERE id = ?').run(microsoftId, usuario.id);
      }
    }

    if (!usuario.ativo) {
      console.warn(`[security] ⚠ Microsoft Auth bloqueado — usuário inativo: ${email}`);
      return res.status(403).json({ error: 'Usuário inativo. Contate o administrador.' });
    }

    const token = jwt.sign(
      { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    console.log(`[security] ✅ Login Microsoft | email=${email}`);
    res.json({
      token,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil,
        provider: 'microsoft',
        precisa_trocar_senha: false,
      },
    });
  } catch (err) {
    console.error('[Microsoft Auth]', err.message);
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token Microsoft inválido ou expirado' });
    }
    res.status(500).json({ error: 'Erro ao autenticar com Microsoft' });
  }
};

// ─── EDITAR USUÁRIO (admin) ───────────────────────────────────────────────────
const editarUsuario = (req, res) => {
  const { id } = req.params;
  const { nome, email, perfil, nova_senha } = req.body;

  if (email && !EMAIL_RE.test(email)) return res.status(400).json({ error: 'Email inválido' });
  if (nome && (typeof nome !== 'string' || nome.trim().length > 100)) return res.status(400).json({ error: 'Nome inválido' });

  const usuario = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
  if (!usuario) return res.status(404).json({ error: 'Usuário não encontrado' });

  const perfilValido = ['admin', 'consultor', 'executivo'].includes(perfil) ? perfil : usuario.perfil;
  const novoEmail    = email ? email.toLowerCase().trim() : usuario.email;
  const novoNome     = nome?.trim() || usuario.nome;

  try {
    if (nova_senha && nova_senha.length >= 6) {
      const hash = bcrypt.hashSync(nova_senha, 10);
      db.prepare('UPDATE usuarios SET nome=?, email=?, perfil=?, senha=?, precisa_trocar_senha=1 WHERE id=?')
        .run(novoNome, novoEmail, perfilValido, hash, id);
      console.log(`[security] ✅ Senha resetada pelo admin | user=${novoEmail} | by=${req.user.email}`);
    } else {
      db.prepare('UPDATE usuarios SET nome=?, email=?, perfil=? WHERE id=?')
        .run(novoNome, novoEmail, perfilValido, id);
    }
    const atualizado = db.prepare('SELECT id,nome,email,perfil,ativo,created_at FROM usuarios WHERE id=?').get(id);
    res.json(atualizado);
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Email já está em uso por outro usuário' });
    console.error('[authController] editarUsuario:', err.message);
    res.status(500).json({ error: 'Erro ao atualizar usuário' });
  }
};

// ─── TOGGLE ATIVO ─────────────────────────────────────────────────────────────
const toggleAtivo = (req, res) => {
  const { id } = req.params;

  if (parseInt(id) === req.user.id) {
    return res.status(400).json({ error: 'Você não pode desativar a sua própria conta' });
  }

  const usuario = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(id);
  if (!usuario) return res.status(404).json({ error: 'Usuário não encontrado' });

  const novoAtivo = usuario.ativo ? 0 : 1;
  db.prepare('UPDATE usuarios SET ativo = ? WHERE id = ?').run(novoAtivo, id);
  console.log(`[security] ${novoAtivo ? '✅' : '⚠'} Usuário ${novoAtivo ? 'ativado' : 'desativado'} | email=${usuario.email} | by=${req.user.email}`);
  res.json({ id: usuario.id, ativo: novoAtivo });
};

// ─── ALTERAR SENHA — PRIMEIRO ACESSO ─────────────────────────────────────────
const alterarSenhaPrimeiroAcesso = (req, res) => {
  const { nova_senha, confirmar_senha } = req.body;

  if (!nova_senha || !confirmar_senha) {
    return res.status(400).json({ error: 'Nova senha e confirmação são obrigatórias' });
  }
  if (typeof nova_senha !== 'string' || typeof confirmar_senha !== 'string') {
    return res.status(400).json({ error: 'Dados inválidos' });
  }
  if (nova_senha !== confirmar_senha) {
    return res.status(400).json({ error: 'As senhas não conferem' });
  }

  const erroSenha = validarSenhaForte(nova_senha);
  if (erroSenha) return res.status(400).json({ error: erroSenha });

  const usuario = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.user.id);
  if (!usuario) return res.status(404).json({ error: 'Usuário não encontrado' });

  if (usuario.provider === 'microsoft') {
    return res.status(400).json({ error: 'Usuários Microsoft não precisam definir senha local' });
  }

  if (usuario.senha && bcrypt.compareSync(nova_senha, usuario.senha)) {
    return res.status(400).json({ error: 'A nova senha não pode ser igual à senha atual' });
  }

  const hash      = bcrypt.hashSync(nova_senha, 10);
  const agora     = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const primAcesso = usuario.primeiro_acesso_em || agora;

  db.prepare(`
    UPDATE usuarios
    SET senha = ?, precisa_trocar_senha = 0, senha_alterada_em = ?, primeiro_acesso_em = ?
    WHERE id = ?
  `).run(hash, agora, primAcesso, req.user.id);

  console.log(`[security] ✅ Primeiro acesso — senha definida | user=${req.user.email}`);
  res.json({ message: 'Senha alterada com sucesso' });
};

module.exports = {
  login, listarUsuarios, criarUsuario, atualizarSenha,
  microsoftLogin, editarUsuario, toggleAtivo, alterarSenhaPrimeiroAcesso,
};
