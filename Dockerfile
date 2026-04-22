FROM node:20-bookworm-slim

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-venv python3-pip build-essential \
  && rm -rf /var/lib/apt/lists/*

COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

COPY engine/requirements.txt ./engine/requirements.txt
RUN python3 -m venv /app/engine/venv \
  && /app/engine/venv/bin/pip install --upgrade pip \
  && /app/engine/venv/bin/pip install --no-cache-dir -r /app/engine/requirements.txt

COPY server ./server
COPY engine ./engine

ENV NODE_ENV=production
ENV PORT=10000
ENV PYTHON_API_PORT=8000
ENV PYTHON_API_URL=http://127.0.0.1:8000
ENV STREAMLIT_PORT=8503
ENV STREAMLIT_INTERNAL_URL=http://127.0.0.1:8503
ENV STREAMLIT_BASE_PATH=dashboard
ENV AUTO_START_LOCAL_SERVICES=true

WORKDIR /app/server

EXPOSE 10000

CMD ["node", "index.js"]
