# =============================================================================
# Image Docker du front : l'app React est construite par Vite, puis servie
# par nginx.
# =============================================================================
#
# Rappel : ce fichier est une RECETTE. Il ne lance rien tout seul.
#   - "docker build" lit cette recette et fabrique une IMAGE (un modèle figé) ;
#   - "docker run" démarre un CONTENEUR (un programme qui tourne) à partir de
#     cette image.
#
# Commandes (à taper dans la VM, après "vagrant ssh") :
#   Construire l'image : docker build -t testperso-front /vagrant/front
#                        (-t donne un nom à l'image ; /vagrant/front est le
#                        dossier qui contient ce Dockerfile)
#
#   Lancer seul        : docker run --rm -p 80:80 testperso-front
#                        → s'arrête aussitôt avec "host not found in upstream
#                        back" : nginx.conf a besoin d'un conteneur nommé
#                        "back" sur le même réseau.
#
#   Lancer avec le back, sur un réseau commun :
#     docker network create test
#     docker run -d --name back --network test testperso-back
#     docker run --rm --network test -p 80:80 testperso-front
#   (À l'étape 5, Compose fera tout cela en une seule commande.)
#
#   Tester             : dans la VM : curl localhost
#                        depuis Windows : http://192.168.56.11
#
# -----------------------------------------------------------------------------
# Build "multi-étapes" : ce fichier contient deux FROM, donc deux étapes.
#   1. Une image Node sert d'atelier : on y installe les outils et on construit
#      l'app. Cette étape est jetée à la fin.
#   2. Une image nginx, plus légère, reçoit uniquement les fichiers construits.
#      C'est elle qui devient l'image "testperso-front".
# Avantage : l'image finale ne contient ni Node, ni node_modules, ni le code
# source. Elle est plus petite (environ 100 Mo au lieu de plusieurs centaines)
# et contient moins de logiciels qui pourraient avoir des failles.
# -----------------------------------------------------------------------------


# =============================================================================
# ÉTAPE 1 : construire l'app React avec Node
# =============================================================================

# FROM : choisit l'image de départ, sur laquelle on construit la nôtre.
#   - "node" : image officielle qui contient Node.js et npm ;
#   - "22" : la version de Node ;
#   - "alpine" : basée sur Alpine Linux, une distribution très légère.
# "AS build" donne le nom "build" à cette étape, pour pouvoir y récupérer des
# fichiers plus bas (voir COPY --from=build).
# Docker télécharge l'image depuis Docker Hub si elle n'est pas déjà présente.
FROM node:22-alpine AS build

# WORKDIR : définit le dossier courant DANS l'image, comme un "cd".
# Le dossier /app est créé s'il n'existe pas. Les instructions suivantes
# (COPY, RUN...) travaillent dedans : "./" veut désormais dire "/app/".
WORKDIR /app

# COPY <source> <destination> : copie des fichiers de ton PC (le dossier
# front/, appelé "contexte de build") vers l'image.
# Ici, seulement la liste des dépendances, copiée dans /app/.
#
# Pourquoi pas tout le code tout de suite ? À cause du CACHE :
# chaque instruction crée une "couche" que Docker garde en mémoire. Au build
# suivant, si une instruction et les fichiers qu'elle utilise n'ont pas
# changé, Docker réutilise la couche au lieu de refaire le travail.
# En copiant ces deux fichiers à part, le "npm ci" (long) n'est refait que si
# les dépendances changent, et pas à chaque modification de App.jsx.
COPY package.json package-lock.json ./

# RUN : exécute une commande PENDANT la construction de l'image. Le résultat
# (ici, le dossier /app/node_modules) est enregistré dans l'image.
# "npm ci" installe exactement les versions notées dans package-lock.json,
# ce qui donne le même résultat à chaque build (contrairement à
# "npm install", qui peut mettre à jour des versions).
# Pas de --omit=dev, contrairement au back : Vite, l'outil qui construit
# l'app, est une "devDependency" et on en a besoin ici.
RUN npm ci

# Copie tout le reste du dossier front/ (src/, index.html, vite.config.js...)
# dans /app/. Les fichiers listés dans .dockerignore sont exclus, en
# particulier les node_modules et dist/ de Windows.
COPY . .

# Lance "vite build" (voir "scripts" dans package.json). Vite transforme le
# code React (JSX) en fichiers HTML, JS et CSS ordinaires, que n'importe quel
# navigateur comprend, et les écrit dans /app/dist.
RUN npm run build


# =============================================================================
# ÉTAPE 2 : l'image finale, nginx + les fichiers construits
# =============================================================================

# Un nouveau FROM repart de zéro, sur une autre image : tout ce qui a été fait
# à l'étape 1 (Node, node_modules, sources) ne fait PAS partie de cette image.
# "nginx:alpine" : image officielle du serveur web nginx, version Alpine.
FROM nginx:alpine

# Remplace la configuration par défaut de nginx (qui affiche une page
# "Welcome to nginx!") par la nôtre : front/nginx.conf.
# Elle sert l'app React et transmet les appels /api/ au back.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# --from=build : copie depuis l'étape 1 (nommée "build" plus haut), et non
# depuis le dossier front/ de ton PC.
# On ne récupère que le résultat du build (/app/dist) et on le place dans
# /usr/share/nginx/html, le dossier dont nginx sert les fichiers.
COPY --from=build /app/dist /usr/share/nginx/html

# EXPOSE : indique que le conteneur écoute sur le port 80 (le port web
# standard). C'est une simple documentation : cela n'ouvre rien.
# Pour rendre le port joignable depuis l'extérieur du conteneur, il faut
# "-p 80:80" avec docker run (port de la VM : port du conteneur), ou
# "ports:" dans Compose.
EXPOSE 80

# Pas de CMD (la commande lancée au démarrage du conteneur) : on garde celle
# de l'image nginx, qui démarre déjà le serveur web au premier plan.
