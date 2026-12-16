# Phase 1 Foundation Notes

## Verified Local Toolchain (Intel Mac x86_64, macOS 12.7.6)

- **Java**: Eclipse Temurin 21.0.12 (`/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home`)
- **Maven**: Apache Maven 3.9.12 (`/opt/anaconda3/bin/mvn`, invoked with `JAVA_HOME` set to Java 21)
- **Python**: Python 3.12.7 (`/usr/local/bin/python3.12`) inside `ai-service/.venv`
- **Node.js / npm**: Node v24.14.1 / npm 11.11.0
- **PostgreSQL**: PostgreSQL 17.5 (`dealmind` database on port 5432)

## Hindsight SDK Verification (`hindsight-client==1.3.2`)

Verified methods on `hindsight_client.Hindsight`:
- `Hindsight(base_url, api_key, timeout)`
- `aget_version()` / `get_version()` -> `VersionResponse`
- `acreate_bank(...)` / `adelete_bank(...)`
- `aretain(...)` / `retain(...)` -> `RetainResponse`
- `arecall(...)` / `recall(...)` -> `RecallResponse` (`results`)
- `areflect(...)` / `reflect(...)` -> `ReflectResponse` (`text`, `based_on`)
- `alist_memories(...)` / `list_memories(...)` -> `ListMemoryUnitsResponse` (`items`, `total`)

## OpenRouter Integration (`openai>=1.60.0`)

- Configured via `AI_PROVIDER=openrouter`, `OPENROUTER_BASE_URL=https://openrouter.ai/api/v1`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_SITE_URL`, `OPENROUTER_APP_NAME`, and `OPENROUTER_TIMEOUT_SECONDS`.
- Model capabilities (`structured_outputs` / `response_format` / `tools`) are validated against `/api/v1/models` before structured inference.

## Health Endpoints

- Spring Boot: `GET http://localhost:8080/api/health`
- FastAPI AI Service: `GET http://localhost:8000/health`, `GET http://localhost:8000/health/hindsight`, `GET http://localhost:8000/health/llm`
- React Frontend: `http://localhost:5173`
