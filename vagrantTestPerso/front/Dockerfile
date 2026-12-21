# Image Docker du front (React construit par Vite, servi par nginx).
# Construire dans VM : docker build -t testperso-front ./front
# Lancer             : docker run --rm -p 80:80 testperso-front
# creer network test : docker network create test
# avec reseau        : docker run --rm --network test -p 80:80
#   via Compose (étape 5). Seul, le conteneur s'arrête, car nginx.conf
#          a besoin d'un conteneur nommé "back" sur le même réseau.
# test dans VM       : curl localhost
# test depuis host   : http://192.168.56.11
#
# Build "multi-étapes" : une première image sert à construire l'app, une
# seconde, plus légère, ne garde que le résultat.

# --- 1. Construction de l'app avec Node ---
# "AS build" donne un nom à cette étape, pour y piocher des fichiers plus bas
FROM node:22-alpine AS build

WORKDIR /app

# Les dépendances d'abord, pour profiter du cache (comme pour le back)
COPY package.json package-lock.json ./

# Pas de --omit=dev ici : Vite, qui construit l'app, est une devDependency
RUN npm ci

# Puis le reste du code (sauf ce qui est listé dans .dockerignore)
COPY . .

# Génère les fichiers statiques (HTML, JS, CSS) dans /app/dist
RUN npm run build

# --- 2. Image finale : nginx + les fichiers construits ---
# Seule cette étape forme l'image finale : ni Node, ni node_modules, ni sources
FROM nginx:alpine

# Remplace le site par défaut de nginx par notre configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# --from=build : copie depuis l'étape 1, et non depuis le dossier front/
COPY --from=build /app/dist /usr/share/nginx/html

# Documente le port écouté (la publication se fait avec -p ou Compose)
EXPOSE 80

# Pas de CMD : l'image nginx fournit déjà la commande qui démarre le serveur
