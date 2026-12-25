# TODO : apprendre Kubernetes avec k3s, dans la VM testk3s

But : déployer dans Kubernetes l'app de `../vagrantDockerCompose` (front nginx + back Express),
suivre le déploiement avec Lens, et surtout **comprendre** chaque étape.

## Avancement

- [x] Étape 1 : la VM (lancée et vérifiée par l'utilisateur)
- [x] Étape 2 : installer k3s à la main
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

## Étape 2 : installer k3s à la main

Fichier : `k3s/config.yaml`, copié dans la VM sous `/etc/rancher/k3s/config.yaml` avant
l'installation. Ansible le réutilisera à l'étape 8.

```bash
sudo mkdir -p /etc/rancher/k3s
sudo cp /vagrant/k3s/config.yaml /etc/rancher/k3s/config.yaml
curl -sfL https://get.k3s.io -o install-k3s.sh
sudo INSTALL_K3S_VERSION='v1.37.4+k3s1' sh install-k3s.sh
```

À retenir :

- k3s est un service Linux (`systemctl status k3s`, `journalctl -u k3s`) ; il survit à `vagrant halt`,
  pas à `vagrant destroy`.
- Dans la VM, `kubectl` et `crictl` demandent `sudo` : le kubeconfig est réservé à root.
- Un pod supprimé est **remplacé** (nouveau nom, nouvelle IP), pas redémarré.
- Kubernetes retrouve les pods par leurs **labels**, pas par leur nom
  (`get pods --show-labels`, `-l k8s-app=kube-dns`).
- Un pod `helm-install-...` en `Completed` est normal : c'est une tâche terminée.

Vérifié par l'utilisateur : nœud `Ready` en `192.168.56.12`, pods système `Running`, pas de Traefik,
CoreDNS recréé après suppression.

À confirmer : snapshot `k3s-installe` pris.

**Reprise : étape 3, se connecter depuis Windows avec kubectl, puis Lens.**
