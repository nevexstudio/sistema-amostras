# Checklist de Entrega — Sistema de Amostras Comerciais

Use esta lista antes de publicar no GitHub e antes do go-live em produção.

---

## Antes de Subir no GitHub

- [ ] `.env` raiz **não** está versionado (verificar com `git ls-files | grep .env`)
- [ ] `backend/.env` **não** está versionado
- [ ] `frontend/.env` **não** está versionado
- [ ] `.env.example` criado na raiz com modelo de todas as variáveis
- [ ] `backend/.env.example` criado/atualizado (sem valores reais)
- [ ] `frontend/.env.example` criado (sem valores reais)
- [ ] Banco SQLite (`backend/data/amostras.db`) **não** está versionado
- [ ] Pasta `backend/uploads/` **não** está versionada
- [ ] Pasta `node_modules/` **não** está versionada
- [ ] `.gitignore` criado e cobre todos os itens acima
- [ ] `DOCUMENTACAO_TI.md` criado e atualizado
- [ ] `CHECKLIST_ENTREGA_TI.md` criado
- [ ] `README.md` atualizado com instruções de deploy

---

## Segurança — Verificar Antes do Go-Live

- [ ] `JWT_SECRET` gerado com 48+ caracteres aleatórios em produção
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```
- [ ] Senha de app Gmail revogada e gerada novamente exclusivamente para este sistema
  (acesse: `myaccount.google.com/apppasswords`)
- [ ] `CORS_ORIGIN` configurado com o domínio real (não IP, não localhost)
- [ ] Rate limit ativo (verificar `middleware/rateLimiter.js`)
- [ ] Stack trace desabilitado em produção (`NODE_ENV=production` no `.env`)
- [ ] Nenhum secret exposto em arquivos `.js`, `.jsx` ou `.json` versionados
- [ ] Uploads validados por MIME + extensão (verificar `middleware/upload.js`)

---

## Ambiente TI

- [ ] Docker instalado no servidor (`docker --version`)
- [ ] Docker Compose instalado (`docker compose version`)
- [ ] Portas definidas e liberadas no firewall (padrão: 3010 backend, 8090 frontend)
- [ ] Domínio ou IP definido para o sistema
- [ ] HTTPS planejado (recomendado: Nginx + Certbot / Caddy na frente dos containers)
- [ ] Arquivo `.env` criado na raiz do projeto no servidor com valores reais
- [ ] CORS configurado com a URL real do frontend
- [ ] SMTP configurado e testado (Gmail App Password)
- [ ] Destinatários de alerta de retirada configurados (`ALERTA_RETIRADA_EMAILS`)
- [ ] Microsoft Entra ID configurado se login Microsoft for necessário
- [ ] Pasta `backend/data/` existe no servidor com permissão de escrita
- [ ] Pasta `backend/uploads/` existe no servidor com permissão de escrita

---

## Testes Funcionais

Executar após o deploy para validar o ambiente:

- [ ] Login com usuário admin (`admin@amostras.com` / `admin123` — **trocar imediatamente**)
- [ ] Login com usuário consultor
- [ ] Login com usuário executivo
- [ ] Primeiro acesso: criar usuário novo e forçar troca de senha
- [ ] Cadastro de nova amostra com foto
- [ ] Retirada de amostra (verificar se e-mail de notificação chega ao time interno)
- [ ] Registro de apresentação vinculada à retirada
- [ ] Tentativa de devolução sem apresentação (deve ser bloqueada)
- [ ] Devolução de amostra com apresentação registrada
- [ ] Dashboard carregando KPIs corretamente
- [ ] Perfil: upload de foto e banner
- [ ] Upload de ficha técnica (PDF)
- [ ] E-mail de alerta de devolução (aguardar cron ou forçar via banco)
- [ ] Login Microsoft (se configurado)

---

## Segurança — Pós-Deploy

- [ ] Acessar o sistema via HTTPS e verificar que HTTP redireciona
- [ ] Testar rate limit: 6 tentativas de login incorretas → deve bloquear por 15 min
- [ ] Verificar headers HTTP de segurança (usar `curl -I https://seudominio.com.br/api/health`)
- [ ] Verificar que `/uploads/` não lista diretórios (deve retornar 403)
- [ ] Firewall: confirmar que porta 3010 e 8090 não são acessíveis diretamente da internet
- [ ] Confirmar que stack trace não aparece em respostas de erro da API
- [ ] Logs do backend funcionando (`docker logs amostras-backend`)

---

## Operações e Manutenção

- [ ] Plano de backup do banco (`./backend/data/amostras.db`) definido e testado
- [ ] Plano de backup dos uploads (`./backend/uploads/`) definido
- [ ] Monitoramento básico: quem acompanha logs e como é notificado de erros
- [ ] Responsável definido para rotacionar senha de app Gmail anualmente
- [ ] Responsável definido para renovar certificado TLS (se manual)
- [ ] Documentação entregue ao time de TI (`DOCUMENTACAO_TI.md`)

---

## Senhas Padrão a Trocar Imediatamente

| Usuário | Senha padrão (seed) | Ação |
|---|---|---|
| `admin@amostras.com` | `admin123` | Trocar no primeiro acesso ou deletar e criar novo admin |
| `joao@amostras.com` | `consultor123` | Trocar ou deletar (é dado de exemplo) |

**Atenção:** esses usuários são criados automaticamente pelo seed se o banco estiver vazio. Em produção, após o primeiro login, trocar as senhas ou deletar e criar usuários reais pelo painel de administração.
