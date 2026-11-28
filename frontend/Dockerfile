# Pilot/production image: build the static app, then serve it with nginx, which also
# forwards /api to the Django backend so the browser stays on one origin.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_FEATURE_LEARN=true
ENV VITE_FEATURE_LEARN=$VITE_FEATURE_LEARN
RUN npm run build

FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
