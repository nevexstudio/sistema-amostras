#!/bin/bash
# ─── Sistema de Controle de Amostras Comerciais ───────────────────────────────
# Script de inicialização rápida

echo ""
echo "╔══════════════════════════════════════════════════════╗"
echo "║     Sistema de Controle de Amostras Comerciais      ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""

# Verifica Node.js
if ! command -v node &> /dev/null; then
  echo "❌ Node.js não encontrado. Instale em: https://nodejs.org"
  exit 1
fi

NODE_V=$(node -e "console.log(parseInt(process.version.replace('v','')))")
if [ "$NODE_V" -lt 18 ]; then
  echo "❌ Node.js 18+ necessário. Versão atual: $(node -v)"
  exit 1
fi

# Instala dependências
echo "📦 Instalando dependências..."
cd backend && npm install --silent 2>/dev/null
cd ../frontend && npm install --silent 2>/dev/null
cd ..

echo ""
echo "🚀 Iniciando servidores..."
echo ""

# Start backend
cd backend
npm run dev &
BACKEND_PID=$!
cd ..

sleep 2

# Start frontend
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

sleep 2

echo "╔══════════════════════════════════════════════════════╗"
echo "║                  Sistema iniciado!                   ║"
echo "╠══════════════════════════════════════════════════════╣"
echo "║  Frontend:  http://localhost:3000                    ║"
echo "║  Backend:   http://localhost:3001                    ║"
echo "╠══════════════════════════════════════════════════════╣"
echo "║  Admin:     admin@amostras.com / admin123            ║"
echo "║  Consultor: joao@amostras.com  / consultor123        ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""
echo "Pressione Ctrl+C para parar."
echo ""

trap "echo ''; echo 'Parando servidores...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" SIGINT SIGTERM
wait
