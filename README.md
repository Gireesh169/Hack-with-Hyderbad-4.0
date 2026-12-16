# DealMind AI

> Every Conversation Builds Intelligence. Every Deal Makes the Agent Smarter.

DealMind AI is an AI-powered Deal Intelligence Agent built with a Spring Boot 3.x (Java 21) business backend, a FastAPI (Python 3.12) AI service backed by Hindsight persistent memory (`RETAIN`, `RECALL`, `REFLECT`) and OpenRouter LLM inference, PostgreSQL, and a React + Vite + Tailwind CSS v4 frontend.

## Monorepo Architecture

```text
DealMind AI/
├── frontend/                  # React + Vite + Tailwind CSS v4 UI (port 5173)
├── backend/dealmind-api/      # Spring Boot 3.x + Java 21 REST API (port 8080)
├── ai-service/                # FastAPI + Python 3.12 + Hindsight SDK + OpenRouter (port 8000)
├── docs/                      # Architecture and setup documentation
├── docker-compose.yml         # Containerized local orchestration
└── .gitignore
```

## Prerequisites (Intel Mac / macOS)

- **Java 21** (`/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home`)
- **Maven 3.9+** (`/opt/anaconda3/bin/mvn` or Homebrew `mvn`)
- **Python 3.12** (`/usr/local/bin/python3.12`)
- **Node.js 20+ & npm**
- **PostgreSQL 14+**

## Environment & OpenRouter Setup

Copy the `.env.example` files and fill in your credentials (never commit `.env` files):

```bash
cp ai-service/.env.example ai-service/.env
cp backend/dealmind-api/.env.example backend/dealmind-api/.env
cp frontend/.env.example frontend/.env
```

### OpenRouter Configuration (`ai-service/.env`)

DealMind AI uses the official `openai` Python SDK configured against OpenRouter's OpenAI-compatible API (`https://openrouter.ai/api/v1`):

```env
AI_PROVIDER=openrouter
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_API_KEY=your-openrouter-api-key
OPENROUTER_MODEL=openai/gpt-4o-mini
OPENROUTER_SITE_URL=http://localhost:5173
OPENROUTER_APP_NAME=DealMind AI
OPENROUTER_TIMEOUT_SECONDS=30
```

- `OPENROUTER_MODEL` must support `structured_outputs` or `response_format` (validated automatically against OpenRouter's `/models` endpoint before structured inference).
- `HINDSIGHT_API_KEY` and `HINDSIGHT_BASE_URL` configure Hindsight Cloud (`RETAIN`, `RECALL`, `REFLECT`).

## Running Locally

### 1. FastAPI AI Service

```bash
cd ai-service
/usr/local/bin/python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/pytest -v
.venv/bin/uvicorn app.main:app --reload --port 8000
```

### 2. Spring Boot Backend

```bash
cd backend/dealmind-api
export JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home
/opt/anaconda3/bin/mvn test
/opt/anaconda3/bin/mvn spring-boot:run
```

### 3. React Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` to view service diagnostics.
# Hack-with-Hyderbad-4.0
