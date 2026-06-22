# Stage 1: Build the React frontend
FROM node:20-slim AS build

WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install all dependencies
RUN npm ci

# Copy codebase
COPY . .

# Expose build arg for Clerk key during Vite compilation
ARG VITE_CLERK_PUBLISHABLE_KEY
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY

# Build the frontend to the /app/dist directory
RUN npm run build

# Stage 2: Production environment
FROM node:20-slim AS production

WORKDIR /app

# Copy package.json and lock
COPY package*.json ./

# Install build tools, ffmpeg for video compression, install production dependencies, rebuild sqlite3 from source, and clean up
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    ffmpeg \
    && npm ci --only=production \
    && npm rebuild sqlite3 --build-from-source \
    && apt-get purge -y --auto-remove python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy built frontend assets from the build stage
COPY --from=build /app/dist ./dist

# Copy backend files (server folder)
COPY --from=build /app/server ./server

# Expose backend port
EXPOSE 5000

# Set environment variable to run in production mode
ENV NODE_ENV=production
ENV PORT=5000

# Command to start the backend server
CMD ["node", "server/server.js"]
