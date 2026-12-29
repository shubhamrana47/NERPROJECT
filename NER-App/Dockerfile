# Node.js API container for Railway / Render (ner-backend).
FROM node:20-alpine

WORKDIR /app/backend

# Install production dependencies (cached separately from source changes)
COPY backend/package*.json ./
RUN npm ci --omit=dev

# Copy backend source
COPY backend/ ./

ENV NODE_ENV=production \
    NODE_OPTIONS="--max-old-space-size=512" \
    PORT=5000

EXPOSE 5000 8080

CMD ["node", "src/server.js"]
