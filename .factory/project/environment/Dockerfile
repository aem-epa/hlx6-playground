FROM node:22-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/playwright-browsers
RUN npm install -g playwright@1.65.1 && npx -y playwright@1.65.1 install --with-deps --only-shell chromium && chmod -R a+rX /opt/playwright-browsers
ENV NODE_PATH=/usr/local/lib/node_modules
