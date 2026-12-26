FROM node:24-alpine AS build
WORKDIR /game
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /game/dist /usr/share/nginx/html
EXPOSE 80
