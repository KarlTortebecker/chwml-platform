FROM node:22-alpine AS development
WORKDIR /app
COPY package*.json ./
# Certains paquets du lockfile retombent sur registry.npmjs.org (au lieu du
# mirroir npmmirror.com) ; le proxy réseau du poste de dev intercepte le TLS
# vers ce registre et le conteneur n'a pas le certificat racine correspondant
# (UNABLE_TO_GET_ISSUER_CERT_LOCALLY). Le poste Windows contourne déjà ça via
# strict-ssl=false dans le .npmrc global — même contournement ici, uniquement
# pour l'image de développement locale.
RUN npm config set strict-ssl false
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["npm", "run", "start:dev"]

FROM development AS build
RUN npm run build

FROM node:22-alpine AS production
WORKDIR /app
COPY package*.json ./
RUN npm config set strict-ssl false
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
EXPOSE 3000
CMD ["node", "dist/main"]

