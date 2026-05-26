# Sistema de Controle de Amostras Comerciais

Sistema web completo para rastrear amostras físicas de EPI e produtos: quem retirou, onde foi apresentada, qual o resultado e se gerou venda. Inclui alertas automáticos de devolução por e-mail, relatórios em PDF/Excel e login via Microsoft (Azure AD — opcional).

---

## Tecnologias

**Backend**
- Node.js 20
- Express 4
- SQLite (`node-sqlite3-wasm`) — banco embutido, sem servidor adicional
- JWT (jsonwebtoken)
- Nodemailer — alertas de devolução por e-mail (Gmail SMTP)
- node-cron — agendamento de alertas
- Multer — upload de imagens (fotos de amostras e perfis)
- PDFKit + ExcelJS — geração de relatórios

**Frontend**
- React 18 + Vite
- React Router DOM
- Axios
- MSAL Browser (`@azure/msal-browser`) — login Microsoft (opcional)

**Infra**
- Docker Compose
- Nginx (proxy reverso + security headers)

---

## Como rodar

### Pré-requisitos

- Docker e Docker Compose instalados

### 1. Variáveis de ambiente

```bash
cp .env.example .env
# Editar .env com os valores reais
```

### 2. Subir com Docker

```bash
docker compose up -d --build
```

- Frontend disponível em: `http://localhost:8090`
- API disponível em: `http://localhost:8090/api/`

### Outros comandos úteis

```bash
docker compose logs -f amostras-backend    # logs do backend em tempo real
docker compose logs -f amostras-frontend   # logs do frontend
docker compose restart amostras-backend    # reiniciar somente o backend
docker compose down                         # parar todos os containers
```

### Sem Docker (desenvolvimento local)

**Backend:**
```bash
cd backend
cp .env.example .env    # preencher variáveis
npm install
node migrate.js         # criar/atualizar banco SQLite
npm run dev             # API em http://localhost:3001
```

**Frontend:**
```bash
cd frontend
cp .env.example .env    # definir VITE_API_URL=http://localhost:3001
npm install
npm run dev             # interface em http://localhost:5173
```

---

## Variáveis de Ambiente

Copiar `.env.example` para `.env` e preencher. Ver também `backend/.env.example` e `frontend/.env.example`.

| Variável | Obrigatória | Descrição |
|---|---|---|
| `JWT_SECRET` | Sim | Chave JWT — mínimo 32 caracteres aleatórios |
| `CORS_ORIGIN` | Sim | URL do frontend sem barra no final (ex: `https://dominio.com.br`) |
| `VITE_API_URL` | Sim | URL pública da API (ex: `https://dominio.com.br/api` ou `/amostras/api`) |
| `EMAIL_USER` | Não | Gmail para envio de alertas de devolução |
| `EMAIL_PASS` | Não | Senha de App do Gmail — gerada em myaccount.google.com/apppasswords |
| `ALERTA_RETIRADA_EMAILS` | Não | E-mails dos responsáveis, separados por vírgula |
| `MICROSOFT_CLIENT_ID` | Não | Client ID do app registrado no Azure (login Microsoft opcional) |
| `MICROSOFT_TENANT_ID` | Não | Tenant ID (padrão: `common` para contas pessoais e corporativas) |
| `VITE_MICROSOFT_REDIRECT_URI` | Não | URL de retorno do OAuth (deve coincidir com o cadastrado no Azure) |

---

## Perfis de Acesso

| Perfil | Permissões |
|---|---|
| `admin` | Gerencia amostras, usuários, visualiza todos os relatórios |
| `consultor` | Retira, apresenta e devolve amostras |
| `executivo` | Visualização: dashboard, histórico, relatórios |

---

## Estrutura do Projeto

```
sistema-amostras/
├── backend/
│   ├── server.js                        # Entry point
│   ├── migrate.js                       # Cria/atualiza schema SQLite
│   ├── src/
│   │   ├── controllers/                 # Lógica de negócio (amostras, auth, dashboard, etc.)
│   │   ├── routes/                      # Endpoints da API REST
│   │   ├── middleware/                  # Auth JWT, rate limiter, upload (Multer)
│   │   ├── services/                    # E-mail, notificações de retirada
│   │   ├── jobs/                        # Cron de alertas de devolução
│   │   └── database/db.js               # Conexão SQLite + schema + migrations inline
│   ├── data/                            # Banco SQLite (não versionado)
│   ├── uploads/                         # Fotos de amostras e perfis (não versionado)
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── pages/                       # Telas: Amostras, Dashboard, Histórico, etc.
│   │   ├── components/                  # Sidebar, Topbar, StatusBadge
│   │   ├── context/                     # AuthContext (estado global de autenticação)
│   │   ├── auth/msalConfig.js           # Configuração MSAL (Microsoft OAuth)
│   │   └── services/api.js              # Cliente HTTP (axios)
│   ├── nginx.conf                       # Nginx interno do container
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── .env.example                         # Modelo de variáveis (raiz — usado pelo docker-compose)
├── docker-compose.yml
├── nginx-externo-vps.conf               # Config Nginx para VPS (subpath /amostras/)
└── start.sh                             # Script auxiliar de deploy
```

---

## Documentação Adicional

- [DOCUMENTACAO_TI.md](./DOCUMENTACAO_TI.md) — documentação técnica completa de implantação
- [CHECKLIST_ENTREGA_TI.md](./CHECKLIST_ENTREGA_TI.md) — checklist de validação pré-entrega

---

## Observações

**Portas:**
- Frontend exposto em: `127.0.0.1:8090:80` (não exposto diretamente na internet)
- Backend (interno Docker): `3001`

**Banco de dados:**
- SQLite em `backend/data/amostras.db` — criado automaticamente no primeiro start
- O volume `./backend/data:/app/data` garante persistência entre rebuilds e deploys
- Não versionado no git (`.gitignore` cobre `backend/data/`)

**Uploads:**
- Fotos de amostras e perfis armazenadas em `backend/uploads/`
- Volume persistido via Docker: `./backend/uploads:/app/uploads`
- Não versionado no git (`.gitignore` cobre `backend/uploads/`)

**Deploy em VPS com subpath `/amostras/`:**
1. Copiar `nginx-externo-vps.conf` para `/etc/nginx/sites-available/sistema-amostras`
2. Editar `server_name`, adicionar os IPs autorizados na seção `allow`
3. Ativar: `sudo ln -s /etc/nginx/sites-available/sistema-amostras /etc/nginx/sites-enabled/`
4. `sudo nginx -t && sudo systemctl reload nginx`

**Login Microsoft (opcional):**
1. Registrar app no Azure Portal: `portal.azure.com` → Azure Active Directory → App registrations
2. Copiar o `Application (client) ID` para `MICROSOFT_CLIENT_ID` no `.env`
3. Adicionar a `VITE_MICROSOFT_REDIRECT_URI` como Redirect URI no Azure
