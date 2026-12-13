FROM node:24.23.0-bookworm-slim

WORKDIR /app

COPY package*.json ./

#Install dependencies directly from package-lock.json
RUN npm ci

COPY . .

RUN npm test

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]