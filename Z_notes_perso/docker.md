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
