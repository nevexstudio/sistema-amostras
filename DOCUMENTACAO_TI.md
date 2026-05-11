# Documentação Técnica — Sistema de Controle de Amostras Comerciais

Documento destinado ao time de TI para implantação, manutenção e suporte do sistema.

---

## Visão Geral

**Nome:** Sistema de Controle de Amostras Comerciais

**Objetivo:** Rastrear o ciclo de vida de amostras físicas de produtos: desde o cadastro em estoque, retirada por consultores, apresentação a clientes, negociação e devolução ao estoque.

**Problema que resolve:** Empresas comerciais emprestam amostras físicas para consultores levarem a clientes. Sem controle, amostras se perdem, não voltam, e não há dados sobre quais geraram venda. Este sistema registra cada movimentação, notifica prazos e gera KPIs de conversão.

**Fluxo principal:**

```
Cadastro de amostra (admin)
        ↓
Retirada pelo consultor  →  Notificação automática ao time interno (e-mail)
        ↓
Apresentação ao cliente  →  Registro de feedback, resultado, chance de fechamento
        ↓
Negociação / proposta / venda
        ↓
Devolução (obrigatória após apresentação)  →  Condição e destino registrados
        ↓
Dashboard: KPIs, ranking, conversão, atrasos
```

---

## Stack Tecnológica

| Componente | Tecnologia | Função |
|---|---|---|
| Frontend | React 18 + Vite | Interface SPA |
| Backend | Node.js 20 + Express 4 | API REST |
| Banco | SQLite (node-sqlite3-wasm) | Persistência de dados |
| Autenticação | JWT (jsonwebtoken) + bcryptjs | Sessões seguras |
| Auth social | MSAL Browser + Microsoft Entra | Login Microsoft opcional |
| E-mail | Nodemailer | Alertas e notificações SMTP |
| Agendamento | node-cron | Job de alertas de devolução |
| Upload | Multer | Fotos de amostra, fichas técnicas, fotos de perfil |
| Segurança | Helmet + express-rate-limit + CORS allowlist | Hardening HTTP |
| Containers | Docker + Docker Compose | Deploy e isolamento |
| Proxy HTTP | Nginx (container frontend) | Serve o build Vite |

---

## Estrutura de Pastas

```
sistema-amostras/
├── .env                          # Variáveis do docker-compose (NÃO versionar)
├── .env.example                  # Modelo sem valores reais
├── .gitignore                    # Proteção de arquivos sensíveis
├── docker-compose.yml            # Orquestração dos containers
├── DOCUMENTACAO_TI.md            # Este arquivo
├── CHECKLIST_ENTREGA_TI.md       # Checklist de entrega
├── README.md                     # Documentação rápida
│
├── backend/
│   ├── Dockerfile                # Imagem Node.js
│   ├── server.js                 # Entry point Express — rotas, middlewares, boot
│   ├── migrate.js                # Migration standalone (executar manualmente se necessário)
│   ├── package.json
│   ├── .env                      # Variáveis locais (NÃO versionar)
│   ├── .env.example              # Modelo sem valores reais
│   ├── data/
│   │   └── amostras.db           # Banco SQLite (NÃO versionar)
│   ├── uploads/
│   │   ├── amostras/             # Fotos de amostras
│   │   ├── fichas/               # Fichas técnicas (PDF, DOC, etc.)
│   │   └── perfis/               # Fotos e banners de usuários
│   └── src/
│       ├── database/
│       │   └── db.js             # Conexão SQLite + schema + migrations inline + seed
│       ├── controllers/
│       │   ├── authController.js         # Login, usuários, primeiro acesso
│       │   ├── amostrasController.js     # CRUD amostras, retirada, devolução
│       │   ├── apresentacoesController.js# Registro e desfecho de apresentações
│       │   ├── dashboardController.js    # KPIs, ranking, conversão
│       │   ├── perfilController.js       # Foto, banner, medalhas
│       │   └── relatoriosController.js   # Exportação de relatórios
│       ├── routes/
│       │   ├── auth.js           # POST /auth/login, /auth/microsoft, /auth/alterar-senha-*
│       │   ├── amostras.js       # GET/POST/PUT/DELETE /amostras, retirar, devolver
│       │   ├── apresentacoes.js  # GET/POST /apresentacoes
│       │   ├── dashboard.js      # GET /dashboard
│       │   ├── perfil.js         # GET/PUT /perfil
│       │   └── relatorios.js     # GET /relatorios
│       ├── middleware/
│       │   ├── auth.js           # JWT validation, adminOnly, selfOrAdmin
│       │   ├── rateLimiter.js    # Rate limit para rotas de autenticação
│       │   └── upload.js         # Multer com validação de MIME + extensão
│       ├── services/
│       │   ├── emailService.js             # Alerta 12h antes de vencer devolução
│       │   └── notificacaoRetiradaService.js # Notificação ao time interno na retirada
│       └── jobs/
│           └── alertaDevolucaoJob.js       # Cron: verifica vencimentos a cada 10 min
│
└── frontend/
    ├── Dockerfile                # Build Vite + serve via Nginx
    ├── nginx.conf                # Config Nginx (SPA fallback)
    ├── vite.config.js
    ├── package.json
    ├── .env                      # Variáveis locais Vite (NÃO versionar)
    ├── .env.example              # Modelo sem valores reais
    └── src/
        ├── App.jsx               # Router + rotas protegidas
        ├── main.jsx              # Entry point React
        ├── auth/
        │   └── msalConfig.js     # Configuração MSAL (Microsoft OAuth)
        ├── context/
        │   └── AuthContext.jsx   # Estado global de autenticação (JWT + perfil)
        ├── services/
        │   └── api.js            # Axios configurado (baseURL via env, interceptors JWT)
        ├── components/
        │   ├── Sidebar.jsx       # Menu lateral com foto de perfil
        │   ├── Topbar.jsx        # Barra superior
        │   └── StatusBadge.jsx   # Badge de status de amostra
        └── pages/
            ├── LoginPage.jsx             # Login local + botão Microsoft
            ├── PrimeiroAcessoPage.jsx    # Troca obrigatória de senha no primeiro acesso
            ├── DashboardPage.jsx         # KPIs, ranking, gráficos
            ├── AmostrasPage.jsx          # Listagem e cadastro de amostras
            ├── RetiradaPage.jsx          # Fluxo de retirada
            ├── ApresentacaoPage.jsx      # Registro e desfecho de apresentação
            ├── HistoricoPage.jsx         # Histórico completo de movimentações
            ├── AnaliticoPage.jsx         # Relatório analítico
            ├── PerfilPage.jsx            # Perfil do usuário, foto, banner, medalhas
            └── UsuariosPage.jsx          # Gestão de usuários (admin)
```

---

## Principais Funcionalidades

### Autenticação

**Arquivos:** `authController.js`, `routes/auth.js`, `middleware/auth.js`, `middleware/rateLimiter.js`, `msalConfig.js`, `LoginPage.jsx`, `PrimeiroAcessoPage.jsx`, `AuthContext.jsx`

- **Login local:** e-mail + senha com bcrypt. JWT retornado com 8h de expiração.
- **Login Microsoft:** via MSAL Browser + Microsoft Entra ID (Azure). O token Microsoft é trocado pelo backend por um JWT interno.
- **Primeiro acesso:** quando admin cria usuário, ele recebe a flag `precisa_trocar_senha = 1`. No primeiro login, é redirecionado para troca obrigatória de senha (mínimo 8 chars, maiúscula, minúscula, número, símbolo).
- **Rate limit:** máximo 5 tentativas em 15 minutos nos endpoints `/auth/login`, `/auth/microsoft` e `/auth/alterar-senha-primeiro-acesso`.
- **JWT:** validado no middleware `auth.js` via `Authorization: Bearer <token>`. Nunca expõe stack trace em produção.

### Usuários e Perfis

**Arquivos:** `authController.js`, `routes/auth.js`, `UsuariosPage.jsx`

Três perfis disponíveis:

| Perfil | Acesso |
|---|---|
| `admin` | Gerencia amostras, usuários, visualiza todos os dados |
| `consultor` | Retira amostras, registra apresentações, vê próprios dados |
| `executivo` | Visualização ampla: dashboard, histórico, relatórios |

- Admin cria/edita/ativa/desativa usuários via `UsuariosPage.jsx`.
- Middleware `adminOnly` bloqueia endpoints de gestão para não-admins.
- `selfOrAdmin` permite que consultores editem apenas seus próprios recursos.

### Amostras

**Arquivos:** `amostrasController.js`, `routes/amostras.js`, `AmostrasPage.jsx`, `RetiradaPage.jsx`, `middleware/upload.js`

- **Cadastro:** código interno único, produto, descrição, marca, categoria, quantidade, foto (JPG/PNG/WebP até 10 MB), ficha técnica (PDF/DOC/XLS até 10 MB).
- **Estoque com quantidades:** cada amostra tem `quantidade_total`, `quantidade_disponivel`, `quantidade_em_uso`, `quantidade_com_cliente`, `quantidade_perdida`. Retirada e devolução atualizam esses contadores atomicamente.
- **Status automático:** calculado com base nas quantidades. Possíveis: `disponivel`, `em_uso`, `com_cliente`, `perdida`, `descartada`.
- **Retirada:** consultor escolhe amostra disponível, informa quantidade e previsão de devolução. Gera movimentação e dispara notificação por e-mail ao time interno.
- **Devolução:** bloqueada pelo sistema se não houver apresentação registrada para a movimentação. Consultor informa condição (`boa`, `danificada`, `perdida`) e destino (`estoque`, `cliente`, `perdida`).
- **Histórico:** cada movimentação fica registrada na tabela `historico` com timestamp.

### Apresentações

**Arquivos:** `apresentacoesController.js`, `routes/apresentacoes.js`, `ApresentacaoPage.jsx`

- **Registro:** vinculado à movimentação em aberto. Campos: cliente, empresa, CNPJ, data, forma (`presencial`, `whatsapp`, `online`), feedback, resultado, chance de fechamento (0-100%).
- **Resultados possíveis:** `interessado`, `sem_interesse`, `negociacao`, `proposta`, `venda`.
- **Desfecho:** após a negociação, consultor registra o desfecho final (`venda` ou `sem_venda`) com motivo e observações.
- **Bloqueio de devolução sem apresentação:** o sistema impede a devolução de uma amostra se não houver pelo menos uma apresentação registrada na movimentação correspondente.

### Dashboard

**Arquivos:** `dashboardController.js`, `routes/dashboard.js`, `DashboardPage.jsx`

KPIs calculados em tempo real via SQL:

- Total de amostras, disponíveis, em uso, com cliente, perdidas
- Total de movimentações, retiradas ativas, devoluções pendentes
- Total de apresentações, por resultado, taxa de conversão
- Ranking de consultores por quantidade de apresentações e conversões
- Alertas de atrasos (amostras com previsão de devolução vencida)
- Evolução mensal de retiradas e devoluções

### Perfil do Usuário

**Arquivos:** `perfilController.js`, `routes/perfil.js`, `PerfilPage.jsx`, `middleware/upload.js`

- Upload de foto de perfil e banner (JPG/PNG/WebP, até 5 MB cada).
- Medalhas automáticas baseadas em atividade (número de apresentações, conversões).
- Ranking individual com posição no time.

### Notificações por E-mail

**Arquivos:** `emailService.js`, `notificacaoRetiradaService.js`, `alertaDevolucaoJob.js`

Dois fluxos de e-mail:

**1. Alerta de devolução (consultor):**
- Cron job a cada 10 minutos (`node-cron`, timezone `America/Sao_Paulo`).
- Verifica movimentações em aberto cuja `previsao_devolucao` vence em até 12h.
- Envia um único e-mail ao consultor (flag `alerta_12h_enviado` evita reenvio).
- E-mail em HTML responsivo com dados da amostra.

**2. Notificação de retirada (time interno):**
- Disparado imediatamente quando uma nova retirada é registrada.
- Destinatários configurados via `ALERTA_RETIRADA_EMAILS` (lista separada por vírgula).
- E-mail em HTML com dados do consultor, produto, quantidades e ação necessária.

Ambos os serviços são tolerantes a falhas: se o SMTP não estiver configurado, logam um aviso e continuam sem bloquear o sistema.

### Segurança

**Arquivos:** `server.js`, `middleware/auth.js`, `middleware/rateLimiter.js`, `middleware/upload.js`

| Mecanismo | Configuração |
|---|---|
| Helmet | Headers HTTP de segurança (HSTS, X-Frame-Options, etc.) |
| CORS allowlist | Apenas origens listadas em `CORS_ORIGIN` são aceitas. Bloqueio logado. |
| Rate limit | 5 req / 15 min nos endpoints de autenticação. |
| JWT | Validado em cada request protegido. Mínimo 32 chars em produção. |
| Upload | Dupla validação: extensão + MIME type. Executáveis explicitamente bloqueados. Nomes aleatórios. |
| Error handler | Stack trace nunca exposto em produção (`NODE_ENV=production`). |
| Logs de segurança | CORS bloqueado, rate limit, acesso negado logados com `[security]` prefix. |

---

## Docker e Deploy

### Containers

| Container | Imagem base | Porta interna | Porta externa |
|---|---|---|---|
| `amostras-backend` | node:20-alpine | 3001 | 3010 |
| `amostras-frontend` | nginx:alpine (após build Vite) | 80 | 8090 |

Ambos na network interna `amostras-net` (bridge).

### Volumes persistentes

| Volume | Conteúdo | Localização no host |
|---|---|---|
| Banco SQLite | `amostras.db` | `./backend/data/` |
| Uploads | Fotos e fichas | `./backend/uploads/` |

**Importante:** esses diretórios devem existir com permissão de escrita antes do primeiro `docker compose up`.

### Variáveis de ambiente no build

O frontend é compilado em tempo de build (`docker compose up --build`). As variáveis `VITE_*` são embutidas no bundle estático pelo Vite. Isso significa que **trocar variáveis do frontend exige rebuild da imagem**.

### Comandos essenciais

```bash
# Subir (ou reconstruir após mudanças)
docker compose up -d --build

# Parar sem apagar volumes
docker compose down

# Logs em tempo real
docker logs -f amostras-backend
docker logs -f amostras-frontend

# Reiniciar apenas o backend
docker compose restart backend

# Status dos containers
docker compose ps

# Executar migration standalone (se necessário)
docker compose exec backend node migrate.js
```

### Configuração de portas no servidor

As portas 3010 e 8090 devem estar abertas no firewall do servidor. Em produção, recomenda-se colocar um proxy reverso (Nginx ou Caddy) na frente e expor apenas 80/443.

---

## Banco de Dados

**Tipo:** SQLite via `node-sqlite3-wasm` (WASM — sem dependência nativa, compatível com Alpine Linux).

**Localização:** `backend/data/amostras.db` (mapeado como volume Docker em `./backend/data/`).

**Tabelas:**

| Tabela | Descrição |
|---|---|
| `usuarios` | Usuários, perfil, senha (bcrypt), Microsoft OAuth, foto, primeiro acesso |
| `amostras` | Cadastro, quantidades, foto, ficha técnica |
| `movimentacoes` | Retiradas e devoluções com quantidades, datas, flags de alerta |
| `apresentacoes` | Apresentações por movimentação, resultado, desfecho, negociação |
| `historico` | Log imutável de todas as ações sobre cada amostra |

**Migrations:** feitas inline no `db.js` via `safeAddColumn` (idempotente — adiciona coluna apenas se não existir). Não há risco de perda de dados ao atualizar o sistema.

**Arquivo `migrate.js`:** migration standalone para reestruturações maiores (executar manualmente com `node migrate.js` dentro do container se necessário).

**Seed automático:** se o banco for novo (nenhum usuário `admin@amostras.com`), insere dados de exemplo. Em produção, o banco já terá dados reais e o seed não executa.

**Backup recomendado:**
```bash
# Cópia simples do arquivo (container pode estar rodando — SQLite WAL mode)
cp ./backend/data/amostras.db ./backup/amostras_$(date +%Y%m%d_%H%M%S).db

# Via Docker
docker compose exec backend cp /app/data/amostras.db /app/data/backup_$(date +%Y%m%d).db
```

---

## Configuração de Ambiente (.env)

### Variáveis obrigatórias em produção

| Variável | Onde | Descrição |
|---|---|---|
| `JWT_SECRET` | `.env` raiz / `backend/.env` | Mínimo 32 chars aleatórios. Gere com: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CORS_ORIGIN` | `.env` raiz | URL do frontend (ex: `https://seudominio.com.br`) |
| `VITE_API_URL` | `.env` raiz | URL pública da API backend (ex: `https://seudominio.com.br`) |
| `EMAIL_USER` | `.env` raiz | E-mail Gmail para envio |
| `EMAIL_PASS` | `.env` raiz | Senha de App do Gmail (não a senha da conta) |
| `ALERTA_RETIRADA_EMAILS` | `.env` raiz | E-mails do time interno separados por vírgula |

### Microsoft Entra ID (login social — opcional)

1. Registrar aplicativo no [portal Azure](https://portal.azure.com) > Microsoft Entra ID > Registros de aplicativo.
2. Adicionar URI de redirecionamento: `https://seudominio.com.br` (tipo: SPA).
3. Copiar o **Client ID** do aplicativo.
4. Preencher `MICROSOFT_CLIENT_ID` e `VITE_MICROSOFT_CLIENT_ID` no `.env`.
5. Se o tenant for corporativo (não pessoal), preencher `MICROSOFT_TENANT_ID` com o ID do tenant.

Se `MICROSOFT_CLIENT_ID` não for preenchido, o botão "Login com Microsoft" simplesmente não aparece — sem erros.

---

## Checklist de Entrega ao TI

Ver arquivo `CHECKLIST_ENTREGA_TI.md` na raiz do projeto.

---

## Pontos de Atenção para Produção

1. **JWT_SECRET fraco:** o valor padrão nos arquivos de exemplo é apenas um placeholder. Gere um secret criptograficamente forte antes do go-live.

2. **HTTPS obrigatório:** em produção, o sistema deve estar atrás de um proxy com TLS (Let's Encrypt via Certbot ou Caddy). Sem HTTPS, cookies e tokens trafegam em texto claro.

3. **Backup do SQLite:** não há backup automático. Configurar cron no host para copiar `backend/data/amostras.db` para storage externo (S3, backup diário).

4. **Rotação de senha de app Gmail:** a senha de app configurada em `EMAIL_PASS` deve ser gerada exclusivamente para este sistema e revogada se comprometida em `myaccount.google.com/apppasswords`.

5. **Firewall:** expor apenas as portas necessárias. Recomendado: bloquear 3010 e 8090 externamente e usar proxy reverso na porta 443.

6. **Logs:** os logs do container ficam no Docker (`docker logs amostras-backend`). Para persistência longa, configurar driver de log (json-file com rotate ou enviar para Loki/CloudWatch).

7. **Escalabilidade:** SQLite é adequado para uso de pequena/média equipe (até ~50 usuários simultâneos). Para maior escala, migrar para PostgreSQL.
