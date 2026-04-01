# Use official Node.js light image
FROM node:20-slim AS builder

WORKDIR /app

# Copy package manifest
COPY package*.json ./

# Install ONLY production dependencies
RUN npm ci --omit=dev

# Second stage: final image
FROM node:20-slim

WORKDIR /app

# Non-root user for security
RUN groupadd -r nodejs && useradd -r -g nodejs nodejs

# Copy only necessary files from builder and source
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

COPY server.js ./
COPY public/ ./public/
COPY src/ ./src/
COPY .env.example .env

# Create empty DB file so permissions are correct
RUN touch finance.db && \
    chown -R nodejs:nodejs /app

USER nodejs

# Standard production environment variables
ENV NODE_ENV=production
ENV PORT=3000

# Metadata
EXPOSE 3000

# Start command
CMD ["node", "server.js"]
