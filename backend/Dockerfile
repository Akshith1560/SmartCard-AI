FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    libpq-dev gcc && \
    rm -rf /var/lib/apt/lists/* && \
    groupadd -r smartcard && useradd -r -g smartcard smartcard

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=smartcard:smartcard . .

USER smartcard

EXPOSE 8080

# Honors Cloud Run injected $PORT (falls back to 8000 for local Docker Compose)
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
