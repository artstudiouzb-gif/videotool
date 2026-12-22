FROM node:22-alpine
WORKDIR /app
# «Монтаж»: joins clips into one video
RUN apk add --no-cache ffmpeg
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY public ./public
VOLUME /app/data
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "src/main.js"]
