# Image Docker du back (Node/Express).
# Construire dans VM : docker build -t testperso-back ./back
# Lancer dans VM     : docker run --rm -p 3000:3000 testperso-back
# avec reseau        : docker run -d --name back --network test testperso-back
#test dans VM       : curl localhost:3000
# test depuis host   : http://192.168.56.11:3000

# Image de base : Node 22 sur Alpine, une distribution Linux très légère
FROM node:22-alpine

# Mode production : Express désactive ses comportements de debug
ENV NODE_ENV=production

# Dossier de travail dans l'image (créé s'il n'existe pas) : les commandes
# suivantes s'exécutent dedans
WORKDIR /app

# On copie d'abord seulement la liste des dépendances. Chaque instruction crée
# une couche mise en cache : tant que ces deux fichiers ne changent pas, Docker
# réutilise le "npm ci" déjà fait, même si le code de index.js a changé.
COPY package.json package-lock.json ./

# "npm ci" installe exactement les versions du package-lock.json ;
# --omit=dev laisse de côté les dépendances de développement
RUN npm ci --omit=dev

# Puis le reste du code (sauf ce qui est listé dans .dockerignore)
COPY . .

# Documente le port écouté. Cela ne le publie pas : c'est le rôle de
# "-p 3000:3000" (docker run) ou de "ports:" (Compose).
EXPOSE 3000

# Tourner avec l'utilisateur "node" (fourni par l'image) plutôt qu'en root :
# limite les dégâts si l'application est compromise
USER node

# Commande lancée au démarrage du conteneur. On appelle node directement, sans
# passer par "npm start", pour ne pas ajouter de processus intermédiaire.
CMD ["node", "index.js"]
