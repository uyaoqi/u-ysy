FROM node:22-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json frontend.mjs server.mjs ./
COPY public ./public
COPY data/site-content.json ./data/site-content.json

EXPOSE 3000 3001

CMD ["node", "frontend.mjs"]
