FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

EXPOSE 3001
# El comando depende de lo que pongas en tu package.json
CMD ["npm", "start"]