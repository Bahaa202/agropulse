FROM python:3.12-slim AS builder
WORKDIR /build
COPY services/ai-agronomy-service/requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 AGRONOMY_KB_DIR=/app/agronomy-kb
RUN groupadd -g 10001 app && useradd -u 10001 -g app -s /usr/sbin/nologin -m app
WORKDIR /app
COPY --from=builder /install /usr/local
COPY services/ai-agronomy-service/app ./app
COPY docs/agronomy-kb ./agronomy-kb
USER 10001
EXPOSE 5002
CMD ["gunicorn", "--bind", "0.0.0.0:5002", "--workers", "2", "--threads", "2", "--timeout", "30", "app.server:app"]
