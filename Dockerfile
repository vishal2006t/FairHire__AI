FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Install libc6-compat for alpine compatibility if needed
RUN apk add --no-cache libc6-compat

COPY package*.json ./
RUN npm install --omit=dev --legacy-peer-deps

COPY . .

# Build step
RUN npm run build || true

EXPOSE 3000

CMD ["node", "-r", "./dns-fix.cjs", "node_modules/.bin/next", "start"]
