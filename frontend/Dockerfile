FROM node:20-alpine
WORKDIR /srv/web
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# 根发布输出到 dist/，/stage/ops/ 嵌套发布输出到 dist/stage/ops/
RUN npm run build
ENV HOST=0.0.0.0 \
    PORT=5173
EXPOSE 5173
# 零依赖静态服务器同时托管站点根旧发布与 /stage/ops/ 迁移发布
CMD ["npm", "run", "serve:releases"]
