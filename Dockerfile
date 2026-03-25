FROM node:20-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
    libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 libgbm1 \
    libpango-1.0-0 libcairo2 libasound2 libxshmfence1 libx11-xcb1 \
    libxfixes3 fonts-liberation libappindicator3-1 xdg-utils \
    ca-certificates wget \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY . .

RUN npm install --ignore-scripts

RUN npx playwright install chromium

RUN cd frontend && npm install && npx vite build

EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000

CMD ["node", "src/server.js"]
