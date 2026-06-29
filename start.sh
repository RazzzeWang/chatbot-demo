#!/bin/bash

# AI Chat - Startup Script
# Starts both backend and frontend servers concurrently

echo "╔══════════════════════════════════════════════╗"
echo "║    🤖 AI Chat - Starting Services...        ║"
echo "╚══════════════════════════════════════════════╝"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

PORT=${PORT:-3002}
BACKEND_URL="http://localhost:$PORT"

check_dependencies() {
  echo -e "${YELLOW}[Setup]${NC} Checking dependencies..."
  
  if ! command -v node &> /dev/null; then
    echo -e "${RED}[Error]${NC} Node.js is not installed. Please install Node.js >= 18.0.0"
    exit 1
  fi
  
  if ! command -v npm &> /dev/null; then
    echo -e "${RED}[Error]${NC} npm is not installed."
    exit 1
  fi
  
  echo -e "${GREEN}[OK]${NC} Node.js version: $(node --version)"
  echo -e "${GREEN}[OK]${NC} npm version: $(npm --version)"
}

install_deps() {
  if [ ! -d "server/node_modules" ]; then
    echo -e "${YELLOW}[Setup]${NC} Installing backend dependencies..."
    cd server && npm install && cd ..
    if [ $? -ne 0 ]; then
      echo -e "${RED}[Error]${NC} Failed to install backend dependencies"
      exit 1
    fi
    echo -e "${GREEN}[OK]${NC} Backend dependencies installed"
  fi
  
  if [ ! -d "client/node_modules" ]; then
    echo -e "${YELLOW}[Setup]${NC} Installing frontend dependencies..."
    cd client && npm install && cd ..
    if [ $? -ne 0 ]; then
      echo -e "${RED}[Error]${NC} Failed to install frontend dependencies"
      exit 1
    fi
    echo -e "${GREEN}[OK]${NC} Frontend dependencies installed"
  fi
}

wait_for_backend() {
  echo -e "${YELLOW}[Backend]${NC} Waiting for backend to start..."
  local attempts=0
  local max_attempts=30
  
  while [ $attempts -lt $max_attempts ]; do
    if curl -s "$BACKEND_URL/chatbot-api/health" | grep -q "ok"; then
      echo -e "${GREEN}[OK]${NC} Backend is ready at $BACKEND_URL"
      return 0
    fi
    attempts=$((attempts + 1))
    sleep 1
  done
  
  echo -e "${RED}[Error]${NC} Backend failed to start within $max_attempts seconds"
  return 1
}

check_dependencies
install_deps

echo -e "${BLUE}[Backend]${NC} Starting server on port $PORT..."
cd server
PORT=$PORT npm run dev &
BACKEND_PID=$!
cd ..

wait_for_backend

echo -e "${GREEN}[Frontend]${NC} Starting React app..."
cd client
npm run dev &
FRONTEND_PID=$!

echo ""
echo "╔══════════════════════════════════════════════╗"
echo "║  ✅ Services Started!                       ║"
echo "║──────────────────────────────────────────────║"
echo "║  Frontend:  http://localhost:5173            ║"
echo "║  Backend:   $BACKEND_URL                      ║"
echo "║  Health:    $BACKEND_URL/chatbot-api/health  ║"
echo "║                                              ║"
echo "║  Press Ctrl+C to stop all services           ║"
echo "╚══════════════════════════════════════════════╝"
echo ""

trap "echo ''; echo 'Shutting down...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" SIGINT SIGTERM

wait