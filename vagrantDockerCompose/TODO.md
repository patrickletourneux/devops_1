# TODO : déployer le front et le back dans Docker, dans la VM testperso

Ce document décrit toutes les étapes du projet (0 à 7) pour un agent qui reprend le travail
sans l'historique de la conversation : toutes les étapes (0 à 7) sont faites.
Tous les chemins sont relatifs à `vagrantDockerCompose/`.

## Avancement

- [x] Étape 0 : prérequis Windows (Hyper-V désactivé, ancienne VM détruite)
- [x] Étape 1 : Vagrantfile (Ubuntu 24.04 + provisioning Ansible)
- [x] Étape 2 : Ansible, installation de Docker (exécuté et vérifié)
- [x] Étape 3 : Dockerfile du back (image construite et testée)
- [x] Étape 4 : Dockerfile du front + conf nginx (image construite et testée)
- [x] Étape 5 : docker-compose.yml (app lancée et testée)
- [x] Étape 6 : lancement de l'app par Ansible (exécuté et vérifié)
- [x] Étape 7 : fins de ligne + vérification de bout en bout (vérifié, sauf le clic dans le navigateur)

## Objectif

Faire tourner le front (React, servi par nginx) et le back (Node/Express) dans des
conteneurs Docker, dans la VM Vagrant `testperso`, et y accéder depuis un navigateur
de l'hôte Windows :

- front : <http://192.168.56.11> (page « hello i am frontend » avec un bouton qui appelle le back)
- back : <http://192.168.56.11:3000> (répond « hello i am backend »)

```text
Navigateur Windows
   ├─ http://192.168.56.11        → conteneur front (nginx :80)
   │                                  /       → app React (dist/)
   │                                  /api/   → proxy vers back:3000 (préfixe /api retiré)
   └─ http://192.168.56.11:3000   → conteneur back (node :3000)
```

Choix déjà validés par l'utilisateur : front en **nginx** (build de prod, pas Vite dev),
provisioning par **Ansible**, VM en **Ubuntu 24.04**.

## État actuel (étapes 0 à 7 faites)

| Élément | Fichier | État |
| --- | --- | --- |
| VM | `Vagrantfile` | Box `bento/ubuntu-24.04`, IP privée `192.168.56.11`, 4 Go, 2 CPU, `vb.gui = true`. Provisioning `ansible_local` avec `ansible/playbook.yml`. Le dossier `vagrantDockerCompose/` est monté dans la VM sous `/vagrant`. |
| Ansible | `ansible/playbook.yml` | Importe `tasks/docker.yml` puis `tasks/app.yml`. Commentaires en français. |
| Ansible | `ansible/tasks/app.yml` | `docker compose up -d --build` dans `/vagrant`, `changed_when` sur `Started` / `Recreated` dans stderr. `vagrant provision` reconstruit et relance l'app. |
| Ansible | `ansible/tasks/docker.yml` | Installe Docker CE + plugin Compose depuis le dépôt officiel, ajoute `vagrant` au groupe `docker`. Exécuté avec succès : Docker 29.10.2, Compose v5.8.1. |
| Back | `back/index.js`, `back/package.json`, `back/package-lock.json` | Express 5, ESM (`"type": "module"`). `GET /` → `hello i am backend`. Port `process.env.PORT \|\| 3000`. Script `npm start` = `node index.js`. |
| Back (Docker) | `back/Dockerfile`, `back/.dockerignore` | Image `testperso-back` (`node:22-alpine`, utilisateur `node`, port 3000). |
| Front | `front/` (Vite + React) | `src/App.jsx` affiche « hello i am frontend » et un bouton qui fait `fetch('/api/')`. `vite.config.js` a un proxy dev `/api` → `http://localhost:3000` avec réécriture qui retire `/api`. `package-lock.json` présent. Build : `npm run build` → `dist/`. |
| Front (Docker) | `front/Dockerfile`, `front/nginx.conf`, `front/.dockerignore` | Image `testperso-front` : build Vite (`node:22-alpine`) puis `nginx:alpine`, port 80. nginx transmet `/api/` à `http://back:3000/` et ne démarre pas si le nom `back` est introuvable. |
| Compose | `docker-compose.yml` | Projet `testperso` : services `back` (port 3000) et `front` (port 80, `depends_on: back`), `restart: unless-stopped`, réseau par défaut `testperso_default`. Conteneurs `testperso-back-1` et `testperso-front-1`. Lancement : `cd /vagrant && docker compose up -d --build`. |
| Git | `.gitattributes` | LF imposé pour `*.sh`, `*.yml`, `*.yaml`, `*.conf`, `Dockerfile`, `.dockerignore`, `Vagrantfile`, `*.js`, `*.jsx`, `*.json` ; CRLF pour `*.bat`. Prioritaire sur `core.autocrlf=true` du poste. |
| Dev local Windows | `start.bat`, `stop.bat` | Lancent / arrêtent back (3000) et front Vite (5173) sur Windows. À conserver tels quels. |

### Hyper-V : résolu (pour info, en cas de régression)

Problème rencontré : VirtualBox tournait en mode NEM (Hyper-V actif), le boot de la VM
se figeait (« Loading essential drivers ») et SSH ne répondait pas.
Résolu par l'utilisateur : Intégrité de la mémoire désactivée, `hypervisorlaunchtype off`,
VBS désactivé, puis redémarrage de Windows.

État vérifié : `(Get-CimInstance Win32_ComputerSystem).HypervisorPresent` vaut `False`,
`VBox.log` indique `HM: HMR3Init: VT-x w/ nested paging...` (plus de `fall back to NEM`),
et `vagrant ssh` répond.

Si la VM se remet à bloquer au boot (par ex. après une mise à jour Windows ou une
réactivation de WSL2 / Docker Desktop), revérifier ces deux points en premier.

## Règles à respecter

- Commentaires des fichiers en **français**, explicatifs (l'utilisateur apprend le DevOps).
- Ne pas modifier le code applicatif (`back/index.js`, `front/src/App.jsx`) : `fetch('/api/')`
  doit fonctionner tel quel derrière nginx.
- Ne pas arrêter de processus que l'agent n'a pas lancé lui-même (l'utilisateur peut avoir
  `npm start` / `npm run dev` ouverts sur les ports 3000 et 5173 sous Windows).
- Ne pas faire `vagrant destroy` sans l'accord de l'utilisateur.
- Les `node_modules` présents sous Windows ne doivent jamais entrer dans les images
  (binaires natifs Windows incompatibles avec Linux) → `.dockerignore`.

---

## Étape 0 : prérequis Windows ✅ FAIT

Fait par l'utilisateur, sur son poste.

- Hyper-V désactivé : `bcdedit /set hypervisorlaunchtype off` (PowerShell admin) puis redémarrage,
  pour que VirtualBox ait accès à VT-x.
- Ancienne VM (box `ubuntu/focal64`) détruite avec `vagrant destroy -f`.

Il a aussi fallu désactiver l'Intégrité de la mémoire et VBS (voir « Hyper-V : résolu »).
Vérifié : l'hyperviseur n'est plus présent et VirtualBox utilise VT-x.

## Étape 1 : Vagrantfile ✅ FAIT

Fichier : `Vagrantfile` (commentaires en français).

- Box `bento/ubuntu-24.04` (pas de box VirtualBox officielle Canonical pour la 24.04).
- Hostname et nom VirtualBox `testperso`, `boot_timeout` 300 s.
- Réseau privé host-only, IP fixe `192.168.56.11` (`192.168.56.10` est pris par la VM `dftd`
  du dossier `../vagrant/`).
- VirtualBox : 4 Go de RAM, 2 CPU, `vb.gui = true`.
- Provisioning `ansible_local` (Ansible installé et exécuté dans la VM, car il ne tourne pas
  nativement sous Windows) avec `ansible/playbook.yml`, chemin relatif à `/vagrant`.

Vérifié : `vagrant validate` passe ; la VM démarre en Ubuntu 24.04.3 LTS (noyau 6.8) et
`vagrant ssh` répond.

## Étape 2 : Ansible, installation de Docker ✅ FAIT

Fichiers : `ansible/playbook.yml`, `ansible/tasks/docker.yml` (commentaires en français).

- `playbook.yml` : `hosts: all`, `become: true`, importe `tasks/docker.yml`.
- `tasks/docker.yml`, d'après <https://docs.docker.com/engine/install/ubuntu/> :
  1. installe `ca-certificates` et `curl` ;
  2. crée `/etc/apt/keyrings` et y télécharge la clé GPG (`docker.asc`) ;
  3. ajoute le dépôt `download.docker.com` (release et architecture détectées par Ansible) ;
  4. installe `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`,
     `docker-compose-plugin` ;
  5. démarre le service `docker` et l'active au boot ;
  6. ajoute l'utilisateur `vagrant` au groupe `docker`.

Vérifié dans la VM : Docker Engine 29.10.2 et Docker Compose v5.8.1 installés,
l'utilisateur `vagrant` fait partie du groupe `docker` (commande `docker` utilisable sans `sudo`).

## Étape 3 : Dockerfile du back ✅ FAIT

Fichiers : `back/Dockerfile`, `back/.dockerignore` (commentaires en français).

- Image de base `node:22-alpine`.
- `WORKDIR /app`, copier `package.json` + `package-lock.json` d'abord, `npm ci --omit=dev`
  (cache des couches), puis copier le reste.
- `ENV NODE_ENV=production`, `EXPOSE 3000`, `USER node` (ne pas tourner en root),
  `CMD ["node", "index.js"]`.
- `.dockerignore` : `node_modules`, `npm-debug.log*`, `.gitignore`, `Dockerfile`, `.dockerignore`.

Vérifié dans la VM : `docker build -t testperso-back /vagrant/back` passe ; le conteneur répond
`hello i am backend` sur `curl localhost:3000/` (VM) et `curl http://192.168.56.11:3000/` (Windows),
tourne avec l'utilisateur `node`, et `/app` ne contient aucun des fichiers exclus.
Le conteneur de test a été supprimé, l'image est restée dans la VM.

## Étape 4 : Dockerfile du front + conf nginx ✅ FAIT

Fichiers : `front/Dockerfile`, `front/nginx.conf`, `front/.dockerignore` (commentaires en français).

- Build multi-étapes :
  1. `FROM node:22-alpine AS build` : `WORKDIR /app`, copier `package.json` +
     `package-lock.json`, `npm ci`, copier le reste, `npm run build` → `/app/dist`.
  2. `FROM nginx:alpine` : copier `/app/dist` dans `/usr/share/nginx/html` et
     `nginx.conf` dans `/etc/nginx/conf.d/default.conf`. `EXPOSE 80`.
- `nginx.conf` (un seul bloc `server`, `listen 80`) :
  - `location /` : `root /usr/share/nginx/html; try_files $uri $uri/ /index.html;`
  - `location /api/` : `proxy_pass http://back:3000/;`. Le `/` final de `proxy_pass` est
    ce qui retire le préfixe `/api` (équivalent du `rewrite` de `vite.config.js`) :
    à commenter dans le fichier. Ajouter `proxy_set_header Host $host;` et
    `proxy_set_header X-Real-IP $remote_addr;`.
  - `back` est le nom du service Compose (résolu par le DNS interne de Docker).
- `.dockerignore` : `node_modules`, `dist`, `npm-debug.log*`, `Dockerfile`, `.dockerignore`.

Vérifié : `docker build -t testperso-front /vagrant/front` passe dans la VM. Front et back lancés
sur un réseau Docker temporaire, testés depuis la VM et depuis Windows (`http://192.168.56.11`) :
`/` renvoie le HTML de l'app et son JS répond 200, `/api/` renvoie `hello i am backend`,
une adresse inconnue renvoie `index.html`. Conteneurs et réseau de test supprimés, images gardées.
Pas encore testé : le clic sur le bouton dans un navigateur (étape 7).

## Étape 5 : docker-compose.yml ✅ FAIT

Fichier : `docker-compose.yml` à la racine de `vagrantDockerCompose/` (commentaires en français).

- `name: testperso` : sans lui, le projet s'appellerait `vagrant` (nom du dossier dans la VM).
  Les images gardent ainsi les noms `testperso-back` et `testperso-front`.

- Service `back` : `build: ./back`, `ports: ["3000:3000"]`, `restart: unless-stopped`.
- Service `front` : `build: ./front`, `ports: ["80:80"]`, `depends_on: [back]`,
  `restart: unless-stopped`.
- Pas de réseau explicite : le réseau par défaut de Compose suffit pour que nginx
  joigne `back:3000`. L'expliquer en commentaire.
- Commenter que le port `3000` publié sert uniquement aux tests directs du back et
  pourra être retiré plus tard (le back ne serait alors joignable que via nginx).

Vérifié dans la VM : `docker compose config` valide le fichier ; `docker compose up -d --build`
construit les deux images, crée le réseau `testperso_default` et démarre `testperso-back-1` puis
`testperso-front-1` (état `Up`). Depuis la VM et depuis Windows : `/` renvoie le HTML de l'app et
son JS répond 200, `/api/` et `:3000/` renvoient `hello i am backend`.
L'app est restée lancée. Pas encore testé : le clic sur le bouton dans un navigateur (étape 7).
Pour l'étape 6 : la sortie de `docker compose up` contient bien `Started` (utile pour `changed_when`).

## Étape 6 : lancement de l'app par Ansible ✅ FAIT

Fichiers : `ansible/tasks/app.yml` (créé), `ansible/playbook.yml` (import ajouté). Commentaires en français.

`ansible/tasks/app.yml` est importé dans `ansible/playbook.yml` **après**
`tasks/docker.yml` (avec un commentaire « Étape 6 »).

- Tâche `ansible.builtin.command: docker compose up -d --build` avec `chdir: /vagrant`.
  (Choix volontairement simple ; le module `community.docker.docker_compose_v2` est
  une évolution possible, ne pas l'utiliser maintenant.)
- La commande n'est pas idempotente au sens Ansible : mettre `changed_when` de façon
  raisonnable (par ex. `changed_when: "'Started' in result.stderr or 'Recreated' in result.stderr"`
  après `register: result`), et le commenter.
Vérifié avec `vagrant provision` :
- app déjà à jour : la tâche est `ok` (`changed=0`), Compose a seulement affiché `Running` ;
- conteneur front arrêté exprès (`docker compose stop front`) : la tâche est `changed` et le front
  redémarre ;
- ensuite, les deux conteneurs sont `Up` ; depuis Windows, `/` renvoie le HTML de l'app,
  `/api/` et `:3000/` renvoient `hello i am backend`.

Pas testé : `vagrant up` sur une VM neuve (il faudrait `vagrant destroy`), ni la reconstruction
déclenchée par une modification du code via Ansible (l'utilisateur avait déjà reconstruit le front).

Avertissement Ansible sans gravité, présent avant l'étape 6 : `tasks/docker.yml` utilise les
variables `ansible_distribution_release` et `ansible_architecture` ; la version d'Ansible de la VM
conseille `ansible_facts["distribution_release"]` et `ansible_facts["architecture"]`.

## Étape 7 : fins de ligne + vérification de bout en bout ✅ FAIT

- Créer `vagrantDockerCompose/.gitattributes` pour forcer LF sur les fichiers lus dans la VM
  ou les conteneurs : `*.sh`, `*.yml`, `*.yaml`, `*.conf`, `Dockerfile`, `Vagrantfile`
  → `text eol=lf`. Garder `*.bat text eol=crlf`.
- Vérifier :
  1. `vagrant reload --provision` (ou `vagrant up` si la VM est arrêtée) se termine sans erreur.
  2. `vagrant ssh -c "docker version && docker compose version && docker ps"` montre
     les conteneurs `front` et `back` en état `Up`.
  3. Depuis Windows : `curl http://192.168.56.11/` renvoie le HTML de l'app,
     `curl http://192.168.56.11/api/` et `curl http://192.168.56.11:3000/` renvoient
     `hello i am backend`.
  4. Indiquer à l'utilisateur d'ouvrir <http://192.168.56.11> dans son navigateur et de
     cliquer sur « Tester le backend ».
- Rendre compte honnêtement de ce qui a été testé et de ce qui ne l'a pas été.

Fait :
- `.gitattributes` créé, avec en plus `.dockerignore`, `*.js`, `*.jsx` et `*.json` (copiés dans les
  images). Les fichiers déjà sur le disque n'ont pas été convertis : tous étaient déjà en LF, sauf
  `front/src/App.jsx` (CRLF, sans conséquence) ; `start.bat` et `stop.bat` sont en LF sur le disque
  (CRLF au prochain checkout).

Vérifié :
1. `vagrant reload --provision` : la VM redémarre, le provisioning se termine sans erreur
   (`ok=9 changed=0 failed=0`). La tâche de l'app est `ok` : au boot, `restart: unless-stopped`
   avait déjà relancé les deux conteneurs.
2. Dans la VM : Docker Engine 29.10.2, Compose v5.8.1, `testperso-back-1` et `testperso-front-1`
   en état `Up`.
3. Depuis Windows : `http://192.168.56.11/` renvoie le HTML de l'app (et son JS répond 200),
   `/api/` et `:3000/` renvoient `hello i am backend`.

Pas testé par l'agent : le clic sur « Tester le backend » dans un navigateur, à faire par
l'utilisateur sur <http://192.168.56.11>.

## Évolutions possibles (hors périmètre, ne pas faire sans demande)

- Retirer la publication du port 3000 (back joignable uniquement via nginx).
- Passer à `community.docker.docker_compose_v2`.
- Ajouter un `healthcheck` au back et `depends_on: condition: service_healthy` au front.
