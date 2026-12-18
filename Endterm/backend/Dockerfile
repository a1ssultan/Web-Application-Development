FROM python:3.12-slim AS base

# No .pyc files; print logs immediately
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /code

# Dependencies are copied first so this layer is cached until requirements.txt changes
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

RUN useradd --create-home appuser


# Used only by compose.test.yaml
FROM base AS test
COPY requirements-dev.txt .
RUN pip install --no-cache-dir -r requirements-dev.txt
COPY . .
USER appuser
CMD ["sh", "-c", "ruff check --no-cache . && pytest -p no:cacheprovider"]


# Default target: the production image, without tests and development tools
FROM base AS production
COPY alembic.ini .
COPY alembic ./alembic
COPY app ./app
COPY scripts ./scripts
USER appuser
EXPOSE 8000
# Apply migrations, then start the API
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
