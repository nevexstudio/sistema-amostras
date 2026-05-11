FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir -p data uploads/amostras uploads/fichas
EXPOSE 3001
CMD ["sh", "-c", "node migrate.js && node server.js"]
