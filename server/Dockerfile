# Deponun kökünden derlenir: sunucu ../shared paketine bağlıdır.
FROM node:24-alpine
WORKDIR /app
COPY shared/package.json shared/package-lock.json shared/
COPY server/package.json server/package-lock.json server/
RUN cd server && npm ci --omit=dev
COPY shared/src shared/src
COPY server/src server/src
WORKDIR /app/server
ENV NODE_ENV=production
CMD ["npm", "start"]
