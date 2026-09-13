FROM node:26-slim AS typescript-builder
WORKDIR /zibell
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci
COPY Client/Source/TS ./Client/Source/TS
RUN npm run build:ts

FROM ghcr.io/astral-sh/uv:python3.14-bookworm-slim
WORKDIR /zibell

COPY pyproject.toml uv.lock .python-version ./
RUN uv sync --frozen --no-dev

COPY Main.py ExportStaticCompendium.py ./
COPY Server ./Server
COPY Client ./Client
COPY --from=typescript-builder /zibell/Client/Resources/JS ./Client/Resources/JS

EXPOSE 8000
CMD ["uv", "run", "--no-dev", "uvicorn", "Main:APPLICATION_SERVICE", "--host", "0.0.0.0", "--port", "8000"]