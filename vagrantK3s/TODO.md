# TODO : apprendre Kubernetes avec k3s, dans la VM testk3s

But : déployer dans Kubernetes l'app de `../vagrantDockerCompose` (front nginx + back Express),
suivre le déploiement avec Freelens, et surtout **comprendre** chaque étape.

## Avancement

- [x] Étape 1 : la VM (lancée et vérifiée par l'utilisateur)
- [x] Étape 2 : installer k3s à la main
- [x] Étape 3 : se connecter depuis Windows avec kubectl, puis Freelens
- [x] Étape 4 : déployer le back
- [x] Étape 5 : déployer le front
- [ ] Étape 6 : casser et dépanner
- [ ] Étape 7 : nouvelle version et retour en arrière
- [ ] Étape 8 : tout automatiser avec Ansible

Ensuite, selon l'envie : Ingress, registre d'images, ConfigMap et Secret, volumes, Helm,
Prometheus/Grafana, CI/CD, deuxième node.

Deuxième node : créer une VM `testk3s2`, y installer k3s en mode **agent** pour qu'elle rejoigne
`testk3s` (adresse du server et token, qui est un secret), puis l'éteindre et regarder les pods repartir
sur l'autre node. Vérifier d'abord que le PC a assez de mémoire.

## Règles

- **Une étape à la fois** : l'agent explique, écrit les fichiers, donne les commandes, pose une ou
  deux questions, puis s'arrête. L'utilisateur lance les commandes et observe.
- **Le vocabulaire Kubernetes est nouveau pour l'utilisateur** : l'agent explique chaque notion avant de
  s'en servir, avec des mots simples, un parallèle Docker et un exemple visible dans le cluster.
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

## Étape 4 : déployer le back

Trois parties, avec un arrêt après chacune :

- [x] 4A : apporter l'image du back à k3s
- [x] 4B : manifeste et Deployment (`manifestes/back-deployment.yaml`)
- [x] 4C : Service (`manifestes/back-service.yaml`)

### 4A. Apporter l'image à k3s

Docker construit l'image, mais k3s ne regarde que son propre stock. On exporte donc l'image de Docker
(`docker save`) et on l'importe dans k3s (`ctr images import`). Dans la VM (`vagrant ssh`) :

```bash
docker build -t testk3s-back:1.0 /app/back      # même Dockerfile qu'avec Compose
docker images testk3s-back                      # Docker la connaît
sudo k3s crictl images | grep testk3s           # rien : k3s ne la connaît pas

docker save testk3s-back:1.0 | sudo k3s ctr images import -    # "-" : lire ce qui arrive du "|"
sudo k3s crictl images | grep testk3s           # docker.io/library/testk3s-back   1.0
```

- `docker.io/library/` est le préfixe par défaut d'un nom d'image sans registre. L'image n'est pas
  pour autant sur Docker Hub.
- Tag `1.0` et pas `latest` : avec `latest`, Kubernetes cherche par défaut à télécharger l'image à chaque
  démarrage de pod, et échouerait puisqu'elle n'est sur aucun registre.
- Si le code du back change, il faut refaire le build **et** l'import.

Vérifié : `testk3s-back:1.0` est dans le stock d'images de k3s.

### 4B. Manifeste et Deployment

Sous Windows, depuis `vagrantK3s/` :

```powershell
$env:KUBECONFIG = "$PWD\kubeconfig\config"
kubectl config current-context                       # testk3s
kubectl apply -f manifestes/back-deployment.yaml
kubectl get deployment,replicaset,pod -l app=back    # les trois objets emboîtés
kubectl logs deployment/back                         # Backend listening on ...
kubectl get pods -l app=back -o wide                 # noter le nom et l'IP du pod
```

Expériences :

1. Dans la VM : `curl http://<IP du pod>:3000`. Cette IP n'est pas joignable depuis Windows.
2. `kubectl delete pod -l app=back`, puis `kubectl get pods -l app=back -o wide` : nouveau nom, nouvelle
   IP. La commande peut attendre environ 30 s, car `index.js` ne gère pas le signal d'arrêt ; le
   remplaçant, lui, arrive tout de suite.
3. Mettre `replicas: 3` dans le fichier, refaire `apply`, regarder dans Freelens (Workloads).

Vérifié : Deployment `back` à 3/3, pods remplacés après suppression.

Qui réagit quand un pod disparaît : le **ReplicaSet** voit qu'il en manque un et en crée un nouveau ;
le **kubelet**, l'agent de k3s sur chaque node, démarre ensuite son conteneur.

### 4C. Service

Sous Windows, depuis `vagrantK3s/` :

```powershell
kubectl apply -f manifestes/back-service.yaml
kubectl get service back                             # EXTERNAL-IP : 192.168.56.12
kubectl get endpointslices -l kubernetes.io/service-name=back    # les IP des 3 pods
kubectl get pods -n kube-system                      # svclb-back-... ouvre le port 3000
curl.exe http://192.168.56.12:3000                   # hello i am backend
kubectl exec deployment/back -- wget -qO- http://back:3000       # par le nom, dans le cluster
```

Expérience : supprimer un des pods, puis refaire `curl.exe` et `get endpointslices`. Les IP des pods
changent, pas l'adresse du Service.

**CoreDNS** traduit le nom `back` en IP du Service ; c'est le **Service** qui trouve les pods par label.

Un `LoadBalancer` est un `ClusterIP` **plus** une ouverture vers l'extérieur. Entre pods, `ClusterIP`
suffit : le `LoadBalancer` du back ne sert qu'à le tester depuis Windows.

Vérifié : Service `back` en `192.168.56.12`, 3 pods trouvés, réponse `hello i am backend` depuis Windows
et par le nom `back` depuis un pod.

Vérifié aussi, après un redémarrage de la VM : le back est revenu seul (mêmes pods, `RESTARTS` à 1).

Reste à essayer : supprimer un pod et rappeler l'adresse.

### Si ça bloque

| Symptôme | Cause probable |
| --- | --- |
| `ErrImagePull`, `ImagePullBackOff` | Image absente de k3s, ou nom/tag différent : refaire 4A |
| `CrashLoopBackOff` | L'application plante : `kubectl logs`, puis `kubectl describe pod` |
| `EXTERNAL-IP` en `<pending>` | Port 3000 déjà pris, ou pod `svclb-back` bloqué |
| Le Service existe mais ne répond pas | EndpointSlice vide : le `selector` ne correspond pas aux labels |

## Étape 5 : déployer le front

Trois parties, avec un arrêt après chacune :

- [x] 5A : redémarrer la VM, puis apporter l'image du front à k3s
- [x] 5B : Deployment (`manifestes/front-deployment.yaml`)
- [x] 5C : Service (`manifestes/front-service.yaml`), et l'app complète

Même trajet que pour le back. La nouveauté : deux applications qui se parlent dans le cluster.

```
navigateur → Service front:80 → un pod front (nginx) → Service back:3000 → un pod back
```

### 5A. Redémarrer, puis apporter l'image

Sous Windows, depuis `vagrantK3s/` :

```powershell
vagrant up
$env:KUBECONFIG = "$PWD\kubeconfig\config"
kubectl get pods -l app=back            # le back est revenu sans aucune commande
curl.exe http://192.168.56.12:3000      # hello i am backend
```

Juste après `vagrant up`, k3s peut avoir besoin d'une ou deux minutes avant de répondre.

Dans la VM (`vagrant ssh`) :

```bash
docker build -t testk3s-front:1.0 /app/front
docker save testk3s-front:1.0 | sudo k3s ctr images import -
sudo k3s crictl images | grep testk3s   # back et front
```

Pourquoi le back revient seul : `kubectl apply` a enregistré l'état voulu dans la **base de données de
k3s**, sur le disque de la VM. Au démarrage, Linux relance le service k3s, qui relit cette base et relance
les conteneurs. Le fichier YAML, lui, n'est plus relu : le modifier sans refaire `apply` ne change rien.

Vérifié : les images `testk3s-back:1.0` et `testk3s-front:1.0` sont dans k3s.

### 5B. Deployment

Sous Windows, depuis `vagrantK3s/` :

```powershell
kubectl apply -f manifestes/front-deployment.yaml
kubectl get deployment,replicaset,pod -l app=front
kubectl logs deployment/front
kubectl exec deployment/front -- wget -qO- http://127.0.0.1/api/    # hello i am backend
```

La dernière commande prouve que nginx joint le back, avant même que le front soit ouvert vers Windows.

nginx cherche le nom `back` à son démarrage, et s'arrête s'il ne le trouve pas. Compose avait
`depends_on` ; ici, Kubernetes relance le conteneur jusqu'à ce que le **Service** `back` existe.

À ce stade, `http://192.168.56.12` ne répond pas : les pods ont des IP internes au cluster
(`10.42.x.x`), et rien n'écoute encore sur le port 80 de la VM. C'est le rôle du Service.

Vérifié : Deployment `front` à 2/2, et nginx obtient la réponse du back sur `/api/`.

### 5C. Service, et l'app complète

```powershell
kubectl apply -f manifestes/front-service.yaml
kubectl get service                     # back:3000 et front:80, même EXTERNAL-IP
curl.exe http://192.168.56.12/api/      # hello i am backend
```

Puis ouvrir `http://192.168.56.12` et cliquer sur « Tester le backend ».

Expériences :

1. `kubectl logs -l app=front --prefix -f`, puis plusieurs clics et `curl.exe` : le préfixe montre quel pod
   a répondu. Un navigateur garde sa connexion ouverte, il peut donc rester sur le même pod.
2. `kubectl delete pod -l app=back`, puis cliquer à nouveau : le front marche toujours, alors que les IP
   des pods du back ont changé. nginx ne connaît que l'IP du Service, qui est stable.

`ClusterIP` ou `LoadBalancer` : la question est « qui appelle ? ».

| Qui appelle le back | `ClusterIP` | `LoadBalancer` |
| --- | --- | --- |
| nginx, depuis un pod (`http://back:3000`) | Oui | Oui |
| Windows (`http://192.168.56.12:3000`) | Non | Oui |

Le navigateur n'appelle que le front : le bouton marcherait donc avec un back en `ClusterIP`. C'est le
choix habituel : seul le point d'entrée est ouvert vers l'extérieur.

Vérifié : page ouverte et bouton utilisé depuis Windows, requêtes réparties sur les deux pods du front,
`/api/` répond encore après le remplacement des 3 pods du back.

### Si ça bloque

| Symptôme | Cause probable |
| --- | --- |
| `ErrImagePull`, `ImagePullBackOff` | Image du front absente de k3s : refaire 5A |
| `CrashLoopBackOff`, avec `host not found in upstream "back"` dans les logs | Service `back` absent : `kubectl get service back` |
| `EXTERNAL-IP` en `<pending>` | Port 80 déjà pris dans la VM, ou pod `svclb-front` bloqué |
| La page s'affiche, mais le bouton donne `HTTP 502` ou `504` | Le front va bien : regarder les pods et l'EndpointSlice du back |

## Notions à expliquer

L'agent les explique à l'utilisateur, puis coche quand c'est compris.

Avant de commencer l'étape 4, avec ce qui tourne déjà dans le cluster :

- [x] Cluster et node (nœud)
- [x] Pod, et sa différence avec un conteneur
- [x] Namespace
- [x] Label, et le selector d'un Service qui le recherche

Pendant l'étape 4, au moment de s'en servir :

- [x] Manifeste
- [x] Deployment et ReplicaSet
- [x] Service (dont LoadBalancer)

### Définitions

| Mot | Définition | Parallèle Docker | Pour le voir |
| --- | --- | --- | --- |
| **Cluster** | L'ensemble des nodes, pilotés par une même API | Aucun : Compose ne gère qu'une machine | `kubectl cluster-info` |
| **Node** | Une machine, physique ou virtuelle, qui fait tourner des pods | La machine où tourne Docker | `kubectl get nodes` |
| **Pod** | Enveloppe autour d'un conteneur (parfois plusieurs, qui partagent la même IP). Jetable : on le remplace, on ne le répare pas | Un conteneur | `kubectl get pods -A -o wide` |
| **Namespace** | Rangement logique dans le cluster, souvent un par application. Ni une machine, ni un mur : les pods communiquent d'un namespace à l'autre par défaut | Le nom de projet de Compose | `kubectl get namespaces` |
| **Label** | Étiquette `clé=valeur` sur un objet. Sert à retrouver les pods, dont le nom change | Les labels Docker, surtout informatifs | `kubectl get pods -A --show-labels` |
| **Manifeste** | Fichier YAML qui décrit l'état voulu ; Kubernetes corrige les écarts | `docker-compose.yml` | `manifestes/` |
| **Deployment** | « Il doit toujours y avoir N pods de cette version ». Gère les changements de version | Un service de Compose | `kubectl get deployments` |
| **ReplicaSet** | Créé par le Deployment ; maintient le bon nombre de pods d'une version | Aucun | `kubectl get replicasets` |
| **Service** | Nom et IP stables devant des pods jetables, retrouvés par label. `LoadBalancer` : joignable aussi depuis l'extérieur | Le nom du service et `ports:` dans Compose | `kubectl get services` |

```
PC Windows (machine physique)
└── VM testk3s = le node, seul node du cluster
    ├── pod coredns-...        namespace kube-system
    ├── pod du back            namespace default (étape 4)
    └── pod du front           namespace default (étape 5)
```

- Un pod par service (front, back, bdd), mais **pas** un node par application : Kubernetes répartit les
  pods de toutes les applications sur les nodes disponibles. On sépare les applications par namespace.
- Notre node s'appelle `testk3s` car k3s a repris le hostname de la VM (`config.vm.hostname`).

**Reprise : étape 6, casser et dépanner.**
