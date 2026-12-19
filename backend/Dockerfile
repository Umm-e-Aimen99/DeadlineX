FROM node:20-slim
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --production --frozen-lockfile
COPY . .
# Wait for SQL Server, create tables (safe to repeat), then start the server
CMD ["sh", "-c", "sleep 20 && node scripts/setupDatabase.js && node server.js"]
