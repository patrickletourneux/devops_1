# =============================================================================
# Image Docker du back : le serveur Node/Express (index.js).
# =============================================================================
#
# Rappel : ce fichier est une RECETTE. Il ne lance rien tout seul.
#   - "docker build" lit cette recette et fabrique une IMAGE (un modèle figé) ;
#   - "docker run" démarre un CONTENEUR (un programme qui tourne) à partir de
#     cette image.
# L'image contient une COPIE du code : après une modification de index.js,
# il faut refaire un "docker build", puis relancer le conteneur.
#
# Commandes (à taper dans la VM, après "vagrant ssh") :
#   Construire l'image : docker build -t testperso-back /vagrant/back
#                        (-t donne un nom à l'image ; /vagrant/back est le
#                        dossier qui contient ce Dockerfile)
#
#   Lancer seul        : docker run --rm -p 3000:3000 testperso-back
#                        (--rm : supprime le conteneur quand il s'arrête ;
#                        -p 3000:3000 : port de la VM : port du conteneur)
#
#   Lancer sur un réseau commun avec le front (le réseau doit exister) :
#     docker network create test
#     docker run -d --name back --network test testperso-back
#                        (-d : en arrière-plan ; --name back : le nom que
#                        nginx.conf utilise pour joindre le back)
#
#   Tester             : dans la VM : curl localhost:3000
#                        depuis Windows : http://192.168.56.11:3000
#                        (seulement si le port est publié avec -p 3000:3000)
#
# Contrairement au front, une seule étape suffit ici : il n'y a rien à
# "construire", Node exécute directement index.js.
# -----------------------------------------------------------------------------


# FROM : choisit l'image de départ, sur laquelle on construit la nôtre.
#   - "node" : image officielle qui contient Node.js et npm ;
#   - "22" : la version de Node ;
#   - "alpine" : basée sur Alpine Linux, une distribution très légère.
# Docker télécharge l'image depuis Docker Hub si elle n'est pas déjà présente.
FROM node:22-alpine

# ENV : crée une variable d'environnement, présente pendant le build ET dans
# le conteneur qui tourne (comme "set" sous Windows ou "export" sous Linux).
# NODE_ENV=production est une convention de l'écosystème Node : Express, par
# exemple, affiche alors des messages d'erreur moins détaillés aux visiteurs
# et met certaines choses en cache.
# (index.js lit aussi la variable PORT : on pourrait la changer au lancement
# avec "docker run -e PORT=4000 ...". Sans elle, il écoute sur 3000.)
ENV NODE_ENV=production

# WORKDIR : définit le dossier courant DANS l'image, comme un "cd".
# Le dossier /app est créé s'il n'existe pas. Les instructions suivantes
# (COPY, RUN, CMD...) travaillent dedans : "./" veut désormais dire "/app/".
WORKDIR /app

# COPY <source> <destination> : copie des fichiers de ton PC (le dossier
# back/, appelé "contexte de build") vers l'image.
# Ici, seulement la liste des dépendances, copiée dans /app/.
#
# Pourquoi pas tout le code tout de suite ? À cause du CACHE :
# chaque instruction crée une "couche" que Docker garde en mémoire. Au build
# suivant, si une instruction et les fichiers qu'elle utilise n'ont pas
# changé, Docker réutilise la couche au lieu de refaire le travail.
# En copiant ces deux fichiers à part, le "npm ci" (long) n'est refait que si
# les dépendances changent, et pas à chaque modification de index.js.
COPY package.json package-lock.json ./

# RUN : exécute une commande PENDANT la construction de l'image. Le résultat
# (ici, le dossier /app/node_modules) est enregistré dans l'image.
# "npm ci" installe exactement les versions notées dans package-lock.json,
# ce qui donne le même résultat à chaque build (contrairement à
# "npm install", qui peut mettre à jour des versions).
# --omit=dev : n'installe pas les "devDependencies" (outils de
# développement), inutiles pour faire tourner le serveur. L'image est plus
# petite. Le back n'en a aucune aujourd'hui, mais c'est une bonne habitude.
RUN npm ci --omit=dev

# Copie tout le reste du dossier back/ (index.js...) dans /app/.
# Les fichiers listés dans .dockerignore sont exclus, en particulier le
# node_modules de Windows, qui écraserait celui installé juste au-dessus.
COPY . .

# EXPOSE : indique que le conteneur écoute sur le port 3000.
# C'est une simple documentation : cela n'ouvre rien.
# Pour rendre le port joignable depuis la VM et Windows, il faut
# "-p 3000:3000" avec docker run, ou "ports:" dans Compose.
# Les autres conteneurs du même réseau (nginx) le joignent sans cela.
EXPOSE 3000

# USER : les instructions suivantes, et le programme lancé au démarrage du
# conteneur, tournent avec l'utilisateur "node" (créé par l'image officielle)
# au lieu de "root", l'administrateur.
# Si quelqu'un trouvait une faille dans l'application, il aurait ainsi moins
# de droits dans le conteneur.
# Placé à la fin : les COPY et RUN au-dessus avaient besoin des droits root.
USER node

# CMD : la commande lancée au DÉMARRAGE du conteneur (pas pendant le build).
# Écrite sous forme de liste ["programme", "argument"] : Docker lance node
# directement, sans passer par un shell.
# On n'utilise pas "npm start" : npm serait un processus intermédiaire
# inutile, qui transmet mal le signal d'arrêt envoyé par "docker stop".
# (Même ainsi, index.js ne gère pas ce signal : "docker stop" attend 10 s
# avant de forcer l'arrêt. Sans gravité.)
CMD ["node", "index.js"]
