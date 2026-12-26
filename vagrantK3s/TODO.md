# TODO : apprendre Kubernetes avec k3s, dans la VM testk3s

But : déployer dans Kubernetes l'app de `../vagrantDockerCompose` (front nginx + back Express),
suivre le déploiement avec Freelens, et surtout **comprendre** chaque étape.

## Avancement

- [x] Étape 1 : la VM (lancée et vérifiée par l'utilisateur)
- [x] Étape 2 : installer k3s à la main
- [x] Étape 3 : se connecter depuis Windows avec kubectl, puis Freelens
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
| Suivi | kubectl, puis Freelens sur Windows | Freelens montre, kubectl explique ; dérivé libre de Lens, sans compte |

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

Snapshot `k3s-installe` pris.

## Étape 3 : se connecter depuis Windows

Fichier : `kubeconfig/config`, copié depuis la VM. C'est un secret, ignoré par Git.

Ne pas nommer ce dossier `.kube` : sous PowerShell, si le dossier courant contient `.kube\config` et que
la variable `HOME` n'existe pas, notre kubectl ignore `KUBECONFIG` et voit une configuration vide.

L'idée : `kubectl` ne contient pas Kubernetes. C'est un simple **client**, qui envoie des requêtes
HTTPS à l'API du cluster (port 6443). Le kubeconfig lui dit où aller et avec quelle identité.
Freelens est un autre client de la même API.

Toutes les commandes se lancent sous Windows, dans PowerShell, depuis `vagrantK3s/`.

### A. Copier le kubeconfig

```powershell
# "sudo" car k3s réserve ce fichier à root ; /vagrant est ce dossier, vu depuis la VM
vagrant ssh -c "mkdir -p /vagrant/kubeconfig && sudo cat /etc/rancher/k3s/k3s.yaml > /vagrant/kubeconfig/config"
git status                              # kubeconfig/ ne doit PAS apparaître

# Dit à kubectl quel fichier lire. Valable dans CE terminal seulement :
# à retaper dans chaque nouveau terminal.
$env:KUBECONFIG = "$PWD\kubeconfig\config"
kubectl config view                     # repérer cluster, user et context (clés masquées)
```

### B. Constater l'échec, puis corriger

Le fichier vise `127.0.0.1`, c'est-à-dire « la machine où je suis » : la VM quand on est dans la VM,
mais Windows quand on est sous Windows.

```powershell
kubectl get nodes                       # échec attendu : lire le message
kubectl config set-cluster default --server=https://192.168.56.12:6443
kubectl config rename-context default testk3s    # un nom plus parlant que "default"
kubectl get nodes                       # testk3s, Ready
```

### C. Observer, avec deux terminaux

```powershell
kubectl version                         # version du client (Windows) et du serveur (k3s)
kubectl get pods -A                     # -A : tous les namespaces

# Terminal 1 : -w (watch) affiche les changements en direct, Ctrl+C pour arrêter
kubectl get pods -n kube-system -w

# Terminal 2 : y redéfinir $env:KUBECONFIG d'abord
kubectl config current-context          # testk3s ? alors on peut supprimer
kubectl delete pod -n kube-system -l k8s-app=kube-dns
```

### D. Freelens

```powershell
winget install -e --id Freelensapp.Freelens --source winget
```

Dans Freelens : ajouter le fichier `vagrantK3s\kubeconfig\config` au catalogue, puis se connecter à
`testk3s`. Retrouver le nœud, les pods de `kube-system` et les logs de CoreDNS. Supprimer le pod
CoreDNS et regarder son remplaçant arriver.

### À retenir

- Un kubeconfig contient trois choses : un **cluster** (adresse et certificat de l'autorité), un
  **user** (la clé) et un **context** (le couple des deux).
- Parallèle Docker : `docker context`, qui choisit le moteur auquel la commande `docker` parle.
- Ce fichier donne tous les droits sur le cluster : jamais dans Git, ni par message.
- `current-context is not set` : `$env:KUBECONFIG` n'est pas défini dans ce terminal.
- `kubectl config current-context` avant toute commande qui supprime.
- Si la VM est recréée ou k3s réinstallé, les certificats changent : refaire A et B.

### Si ça bloque

| Message | Cause probable |
| --- | --- |
| Connexion refusée sur `127.0.0.1` ou `localhost:8080` | Adresse non corrigée, ou `KUBECONFIG` absent de ce terminal |
| Délai dépassé sur `192.168.56.12` | VM éteinte, ou k3s arrêté (`systemctl status k3s` dans la VM) |
| `certificate signed by unknown authority` | Kubeconfig périmé : refaire A et B |

Vérifié par l'utilisateur : `testk3s` visible dans Freelens avec les pods de `kube-system`, CoreDNS
recréé après suppression. `kubectl get nodes` sous Windows : `Ready`, `v1.37.4+k3s1`.

**Reprise : étape 4, déployer le back.**
