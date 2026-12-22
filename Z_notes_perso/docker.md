# dans terminal wsl2
docker build -t dftd/telnet-server:v1 .
docker images
docker run -p 2323:2323 -d --name telnet-server dftd/telnet-server:v1
docker container ls -f name=telnet-server
docker container stop telnet-server
docker container start telnet-server
docker exec telnet-server env
docker exec -it telnet-server sh 
docker exec -it telnet-server /bin/sh       then  exit
docker container rm telnet-server
docker inspect telnet-server
docker history dftd/telnet-server:v1
docker stats --no-stream telnet-server
docker logs telnet-server



# Docker : les termes dans l'ordre

Voici les termes dans l'ordre où vous les rencontrez, de l'installation jusqu'à une application complète.

## Les bases à avoir en place

1. **Docker daemon** (`dockerd`) : le moteur, qui doit tourner avant toute chose.
2. **Docker CLI** : la commande `docker`, pour lui donner des ordres.

## Obtenir ou construire une image

3. **Registry** : le serveur d'où viennent les images.
4. **Docker Hub** : le registry utilisé par défaut.
5. **Tag** : la version de l'image que vous choisissez.
6. **Dockerfile** : la recette de votre propre image, qui part généralement d'une image existante (`FROM python:3.13-slim`).
7. **Image** : le résultat de `docker build`, ou d'un `docker pull`.

## Lancer l'application

8. **Conteneur** : l'image en cours d'exécution, via `docker run`.
9. **Port mapping** : pour accéder à l'application depuis votre machine.
10. **Volume** : pour conserver les données.
11. **Network** : pour faire communiquer plusieurs conteneurs.

## Passer à plusieurs conteneurs

12. **Docker Compose** : il décrit les services, ports, volumes et réseaux dans un seul fichier, et lance le tout.

## Vue d'ensemble

```
Daemon + CLI → Registry → Dockerfile → Image → Conteneur → Ports / Volumes / Network → Compose
```

## À savoir
- Cet ordre est celui de l'apprentissage et n'est pas strict.
- Les ports, volumes et réseaux se configurent **au moment** du `docker run`, pas après.
- Le Dockerfile est inutile si vous utilisez une image toute prête, comme `nginx` ou `postgres`.
- Pour publier votre image, vous revenez au registry avec `docker push`.


## Sous le capot : namespaces et cgroups

Ce sont deux fonctions du **noyau Linux** sur lesquelles reposent les conteneurs. Docker les configure au moment du `docker run`.

### Namespaces : ce que le conteneur peut voir

| Namespace | Ce qu'il isole |
|---|---|
| `pid` | Les processus (le premier du conteneur a le PID 1) |
| `net` | Les interfaces réseau, adresses IP et ports |
| `mnt` | Les points de montage, donc l'arborescence de fichiers visible |
| `uts` | Le nom d'hôte |
| `ipc` | La communication entre processus (mémoire partagée, files de messages) |
| `user` | Les identifiants d'utilisateurs (root dans le conteneur peut être un utilisateur ordinaire sur l'hôte ; non activé par défaut dans Docker) |
| `cgroup` | La vue de la hiérarchie des cgroups |

### Cgroups (*control groups*) : ce que le conteneur peut consommer

Ils limitent et mesurent les ressources d'un groupe de processus : CPU, mémoire, accès disque, nombre de processus.

```bash
docker run -d --memory=512m --cpus=1 --pids-limit=100 nginx
```

Le conteneur est limité à 512 Mo de RAM, l'équivalent d'un cœur et 100 processus. S'il dépasse sa limite de mémoire et que celle-ci ne peut pas être libérée, le noyau tue un de ses processus (*OOM kill*). Sans ces options, il n'y a généralement pas de limite.

### En résumé

```
Conteneur = processus + namespaces (isolation) + cgroups (limites) + système de fichiers de l'image
```

The main point to remember is that namespaces limit what you can see,
while cgroups limit what you can use. Without these features, containers
would not be secure or useful.

Un conteneur est un processus ordinaire de l'hôte, isolé et limité. Comme le noyau est partagé, l'isolation est moins forte que celle d'une machine virtuelle. Docker la renforce avec les *capabilities*, *seccomp*, AppArmor ou SELinux.

## links
registry
https://hub.docker.com/search?type=image

docker file 
https://docs.docker.com/reference/dockerfile

