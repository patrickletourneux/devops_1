# TODO : apprendre Kubernetes avec k3s, dans la VM testk3s

But : déployer dans Kubernetes l'app de `../vagrantDockerCompose` (front nginx + back Express),
suivre le déploiement avec Lens, et surtout **comprendre** chaque étape.

## Avancement

- [x] Étape 1 : la VM (lancée et vérifiée par l'utilisateur)
- [ ] Étape 2 : installer k3s à la main
- [ ] Étape 3 : se connecter depuis Windows avec kubectl, puis Lens
- [ ] Étape 4 : déployer le back
- [ ] Étape 5 : déployer le front
- [ ] Étape 6 : casser et dépanner
- [ ] Étape 7 : nouvelle version et retour en arrière
- [ ] Étape 8 : tout automatiser avec Ansible

Ensuite, selon l'envie : Ingress, registre d'images, ConfigMap et Secret, volumes, Helm,
Prometheus/Grafana, CI/CD.

## Règles

- **Une étape à la fois** : l'agent explique, écrit les fichiers, donne les commandes, pose une ou
  deux questions, puis s'arrête. L'utilisateur lance les commandes et observe.
- Fichiers très commentés, en français, avec le parallèle Docker / Compose.
- Ne pas modifier `../vagrantDockerCompose` (monté en lecture seule sous `/app`).
- D'abord à la main, Ansible à l'étape 8.
- Pas de `vagrant destroy` sans l'accord de l'utilisateur.

## Choix faits

| Sujet | Choix | Raison |
| --- | --- | --- |
| Kubernetes | k3s `v1.37.4+k3s1` | Vrai Kubernetes, léger, installé comme sur un serveur |
| VM | `testk3s`, `192.168.56.12`, 4 Go, 2 CPU | Séparée de `testperso`, qui garde Compose |
| Accès à l'app | Services LoadBalancer, ports 80 et 3000 | Mêmes ports qu'avec Compose |
| Traefik | Désactivé | Il occuperait le port 80 ; à revoir avec l'Ingress |
| Suivi | kubectl, puis Lens sur Windows | Lens montre, kubectl explique |

## Étape 1 : la VM

Fichiers : `Vagrantfile`, `ansible/playbook.yml`, `.gitattributes`, `.gitignore`.

À retenir :

- Une VM a son propre noyau ; un conteneur partage celui de la machine qui l'héberge.
- Docker construit les images ; k3s fait tourner les conteneurs avec son propre moteur, containerd.
- Docker et k3s ont chacun leur stock d'images : une image construite par Docker doit être apportée
  à k3s (`docker save ... | sudo k3s ctr images import -`, ou un registre).

Vérifié par l'utilisateur : la VM démarre, Docker répond, `/app` est en lecture seule, snapshot
`avant-k3s` pris.

**Reprise : étape 2, installer k3s à la main.**
