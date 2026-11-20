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

# Image de production : construite seule (sans dépendre de l'étage de développement) et sans désactiver la vérification
# SSL de npm, sauf demande explicite (--build-arg NPM_STRICT_SSL=false) derrière un proxy qui intercepte le TLS.
# Dépendances complètes conservées : les chargements du catalogue et des comptes (`npm run seed:*`) utilisent ts-node.
FROM node:22-alpine AS production
WORKDIR /app
ARG NPM_STRICT_SSL=true
RUN npm config set strict-ssl ${NPM_STRICT_SSL}
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "dist/main"]
