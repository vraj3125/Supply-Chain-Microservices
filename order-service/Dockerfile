# Use official Node LTS
FROM node:22-alpine

# Create app directory
WORKDIR /usr/src/app

# Install dependencies first for caching
COPY package*.json ./

RUN npm install

# Copy source code
COPY . .

# expose port (set correct port in docker-compose)
EXPOSE 3003

# Use a non-root user for security
# RUN addgroup -S appgroup && adduser -S appuser -G appgroup
# USER appuser

# Start command - prefer using environment variable for port, default example:
CMD ["npm", "start"]
