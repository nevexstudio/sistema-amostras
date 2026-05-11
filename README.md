# Sistema de Controle de Amostras Comerciais

Sistema completo para rastrear amostras físicas: quem retirou, onde foi apresentada, qual o resultado e se gerou venda.

Para documentação técnica completa de implantação, ver [DOCUMENTACAO_TI.md](./DOCUMENTACAO_TI.md).

---

## Instalação Local (desenvolvimento)

### Pré-requisitos

- Node.js 20+
- npm

### Backend

```bash
cd backend
cp .env.example .env       # preencher variáveis
npm install
npm run dev
```

Servidor sobe em: `http://localhost:3001`

### Frontend

```bash
cd frontend
cp .env.example .env       # preencher variáveis
npm install
npm run dev
```

Interface disponível em: `http://localhost:5173`

---

## Deploy com Docker

### Pré-requisitos

- Docker e Docker Compose instalados no servidor

### Configurar variáveis de ambiente

```bash
cp .env.example .env
# Editar .env com os valores reais
```

### Subir os containers

```bash
docker compose up -d --build
```

- Backend disponível em: `http://servidor:3010`
- Frontend disponível em: `http://servidor:8090`

### Outros comandos úteis

```bash
docker compose down                      # parar
docker compose restart backend           # reiniciar backend
docker logs -f amostras-backend          # logs em tempo real
docker logs -f amostras-frontend
```

---

## Variáveis de Ambiente

Copiar `.env.example` para `.env` e preencher:

| Variável | Obrigatória | Descrição |
|---|---|---|
| `JWT_SECRET` | Sim | Mínimo 32 chars aleatórios em produção |
| `CORS_ORIGIN` | Sim | URL do frontend (ex: `https://dominio.com.br`) |
| `VITE_API_URL` | Sim | URL pública da API |
| `EMAIL_USER` | Não | Gmail para envio de alertas |
| `EMAIL_PASS` | Não | Senha de App do Gmail |
| `ALERTA_RETIRADA_EMAILS` | Não | E-mails internos para notificação de retirada |
| `MICROSOFT_CLIENT_ID` | Não | Client ID do app Azure para login Microsoft |

Ver modelos: `.env.example`, `backend/.env.example`, `frontend/.env.example`.

---

## Estrutura do Projeto

```
sistema-amostras/
├── backend/                  # API Node.js + Express
│   ├── server.js             # Entry point
│   ├── src/
│   │   ├── controllers/      # Lógica de negócio
│   │   ├── routes/           # Endpoints da API
│   │   ├── middleware/       # Auth, rate limit, upload
│   │   ├── services/         # E-mail (alertas)
│   │   ├── jobs/             # Cron de alertas de devolução
│   │   └── database/db.js    # SQLite + schema + migrations
│   └── data/amostras.db      # Banco SQLite (não versionado)
└── frontend/                 # React + Vite
    └── src/
        ├── pages/            # Telas do sistema
        ├── components/       # Componentes reutilizáveis
        ├── context/          # Estado global (auth)
        └── services/api.js   # Cliente HTTP (axios)
```

---

## Perfis de Acesso

| Perfil | Permissões |
|---|---|
| `admin` | Gerencia amostras, usuários e visualiza tudo |
| `consultor` | Retira, apresenta, devolve amostras |
| `executivo` | Visualização: dashboard, histórico, relatórios |

---

## Documentação

- [DOCUMENTACAO_TI.md](./DOCUMENTACAO_TI.md) — documentação técnica completa para implantação
- [CHECKLIST_ENTREGA_TI.md](./CHECKLIST_ENTREGA_TI.md) — checklist de entrega e validação
