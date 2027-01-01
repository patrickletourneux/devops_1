# TODO : apprendre Kubernetes avec k3s, dans la VM testk3s

But : déployer dans Kubernetes l'app de `../vagrantDockerCompose` (front nginx + back Express),
suivre le déploiement avec Freelens, et surtout **comprendre** chaque étape.

Vue d'ensemble des outils : [SCHEMA.md](SCHEMA.md).

## Avancement

- [x] Étape 1 : la VM (lancée et vérifiée par l'utilisateur)
- [x] Étape 2 : installer k3s à la main
- [x] Étape 3 : se connecter depuis Windows avec kubectl, puis Freelens
- [x] Étape 4 : déployer le back
- [x] Étape 5 : déployer le front
- [x] Étape 6 : casser et dépanner
- [x] Étape 7 : nouvelle version et retour en arrière
- [x] Étape 8 : tout automatiser avec Ansible
- [x] Étape 9 : empaqueter l'app avec Helm
- [ ] Étape 10 : construire et déployer avec Jenkins

Ensuite, selon l'envie : registre d'images, ConfigMap et Secret, Ingress, volumes,
Prometheus/Grafana, deuxième node.

Deuxième node : créer une VM `testk3s2`, y installer k3s en mode **agent** pour qu'elle rejoigne
`testk3s` (adresse du server et token, qui est un secret), puis l'éteindre et regarder les pods repartir
sur l'autre node. Vérifier d'abord que le PC a assez de mémoire.

## Règles

- **Une étape à la fois** : l'agent explique, écrit les fichiers, donne les commandes, pose une ou
  deux questions, puis s'arrête. L'utilisateur lance les commandes et observe.
- **Le vocabulaire Kubernetes est nouveau pour l'utilisateur** : l'agent explique chaque notion avant de
  s'en servir, avec des mots simples, un parallèle Docker et un exemple visible dans le cluster.
- Fichiers très commentés, en français, avec le parallèle Docker / Compose.
- Ne pas modifier `../vagrantDockerCompose` (monté en lecture seule sous `/app`), sauf `back/index.js`, qui
  contient la version 1.1 du back depuis l'étape 7.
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
- Depuis l'étape 7, `/app/back` contient le code de la 1.1 : ne plus relancer le build avec le tag `1.0`, qui
  contiendrait alors le mauvais code.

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

## Étape 6 : casser et dépanner

Quatre parties, avec un arrêt après chacune :

- [x] 6A : la méthode, et une image introuvable (guidée)
- [x] 6B : première enquête
- [x] 6C : deux enquêtes où tous les pods sont `Running`
- [x] 6D : les sondes, pour que Kubernetes détecte lui-même une app qui ne répond plus

Chaque panne est un fichier de `pannes/` : la copie d'un bon manifeste, avec **une seule** erreur. Pour
réparer, on réapplique le bon fichier de `manifestes/`. À partir de 6B, ne pas ouvrir le fichier de panne
avant d'avoir cherché : l'agent donne la solution après.

### La méthode

Du plus large au plus précis :

| Question | Commande |
| --- | --- |
| Qu'est-ce qui ne va pas ? | `kubectl get pods` : colonnes READY, STATUS, RESTARTS |
| Pourquoi, selon Kubernetes ? | `kubectl describe pod <nom>` : les `Events`, tout en bas |
| Pourquoi, selon l'application ? | `kubectl logs <nom>` ; ajouter `--previous` si le conteneur a redémarré |
| Le Service trouve-t-il des pods ? | `kubectl get endpointslices -l kubernetes.io/service-name=back` |

Et toujours : l'utilisateur final voit-il la panne ? `curl.exe http://192.168.56.12/api/`

Parallèle Docker : `docker ps -a`, `docker inspect`, `docker logs`. Les **Events** n'ont pas d'équivalent
direct : c'est le journal de ce que Kubernetes a tenté de faire pour ce pod. Il est effacé après une heure
environ.

### 6A. Une image introuvable

Sous Windows, depuis `vagrantK3s/`. D'abord, vérifier que tout va bien avant de casser :

```powershell
$env:KUBECONFIG = "$PWD\kubeconfig\config"
kubectl config current-context           # testk3s
kubectl get deployments                  # back 3/3, front 2/2
curl.exe http://192.168.56.12/api/       # hello i am backend
```

Casser, puis suivre la méthode :

```powershell
kubectl apply -f pannes/panne-1.yaml     # accepté : Kubernetes ne vérifie pas que l'image existe
kubectl get pods -l app=back             # combien de pods ? lequel est en échec ?
kubectl describe pod <nom du pod en échec>    # lire les Events, tout en bas
kubectl logs <nom du pod en échec>       # que répond la commande, et pourquoi ?
curl.exe http://192.168.56.12/api/       # l'app marche-t-elle encore ?
kubectl get replicasets -l app=back      # deux ReplicaSets actifs : l'ancien et le nouveau
```

Réparer :

```powershell
kubectl apply -f manifestes/back-deployment.yaml
kubectl rollout status deployment/back   # attend que le déploiement soit terminé
kubectl get pods -l app=back             # 3 pods Running
```

À retenir :

- Le pod existait, mais son conteneur n'a jamais démarré : rien dans `logs`, tout est dans `describe`.
- Changer l'image, c'est demander une **nouvelle version**. Le Deployment fait alors un **rolling update** :
  il crée un nouveau pod **en plus**, attend qu'il soit prêt, et seulement ensuite retire un ancien.
- Ici, le nouveau pod n'est jamais prêt : le remplacement reste bloqué, et les 3 anciens pods continuent de
  répondre. Une mauvaise version ne coupe donc pas l'app.
- Les 3 pods sont identiques : en perdre un retire de la capacité, pas une fonctionnalité.

Vérifié : erreur d'image trouvée par l'utilisateur ; après réparation, les 3 pods d'origine sont toujours là
(4 h 35 d'âge, `RESTARTS` à 0) et `/api/` répond.

### 6B. Première enquête

Terminal 1, à laisser ouvert (y définir aussi `$env:KUBECONFIG`) :

```powershell
kubectl get pods -l app=back -w
```

Terminal 2 :

```powershell
kubectl apply -f pannes/panne-2.yaml
```

Suivre la méthode pour trouver la cause, puis réparer :

```powershell
kubectl apply -f manifestes/back-deployment.yaml
kubectl rollout status deployment/back
```

À retenir :

- La cause était dans `logs` : `Cannot find module '/app/absent.js'`. Dans un manifeste, `command:` remplace
  la commande de démarrage de l'image (le `CMD` de notre Dockerfile).
- `CrashLoopBackOff` : le conteneur démarre, plante, et Kubernetes attend de plus en plus longtemps (jusqu'à
  5 minutes) avant de le relancer. Même pod, `RESTARTS` qui monte.
- Conteneur jamais démarré : `describe`. Conteneur démarré puis planté : `logs`.
- Sans sonde, un pod est « prêt » dès que son conteneur a démarré. Kubernetes a donc retiré un ancien pod,
  alors que la nouvelle version plantait : il n'en restait que 2 sur 3.

Vérifié : cause trouvée par l'utilisateur ; `/api/` répondait toujours, grâce aux 2 anciens pods.

### 6C. Deux enquêtes où tous les pods sont `Running`

Une panne à la fois : casser, chercher, réparer, puis passer à la suivante.

```powershell
kubectl apply -f pannes/panne-3.yaml     # puis, une fois réparé : pannes/panne-4.yaml
kubectl get pods
curl.exe -i http://192.168.56.12/api/    # -i : affiche aussi le code HTTP
```

Suivre le trajet d'une requête, maillon par maillon : front, Service `back`, pods du back. Réparer :

```powershell
kubectl apply -f manifestes/             # tout le dossier : seul ce qui a changé est modifié
```

À retenir :

- **Panne 3** : le Service `back` cherchait `app=backend`, alors que les pods portent `app=back`. Sa liste de
  pods (EndpointSlice) était vide. Kubernetes ne signale rien : un Service sans pod est valide.
  Comparer `kubectl get service back -o wide` et `kubectl get pods --show-labels`.
- **Panne 4** : la variable `PORT=4000` faisait écouter Express sur 4000, alors que le Service envoie sur
  `targetPort: 3000`. Seul indice : `Backend listening on http://localhost:4000` dans les logs.
- `containerPort` est une simple documentation : le laisser à 3000 n'a rien empêché.
- `Running` veut dire « le processus tourne », pas « l'app répond ». Les 3 bons pods ont donc été remplacés
  par 3 mauvais, sans aucune alerte. C'est ce que les sondes vont corriger (6D).
- Les logs du **front** montrent l'échec (`502`, `Connection refused`) quand ceux du back n'ont rien.

Vérifié : les deux causes ont été trouvées par l'utilisateur (endpoints vides, puis port 4000 dans les logs).

### 6D. Les sondes

Une **sonde** est un test que Kubernetes fait lui-même, en continu, sur chaque pod. C'est le kubelet, l'agent
de k3s sur le node, qui appelle directement l'IP du pod. Parallèle Docker : `healthcheck`.

| Sonde | Question | Si le test échoue |
| --- | --- | --- |
| **readinessProbe** | Peut-il recevoir des requêtes ? | Pod à `0/1`, retiré du Service ; conteneur **pas** redémarré |
| **livenessProbe** | Faut-il le relancer ? | Conteneur redémarré, dans le même pod |

Le back a les deux, le front seulement la première, sur `/`. Une sonde teste **son** application, pas celles
dont elle dépend : tester `/api/` ferait tomber le front en même temps que le back.

Mettre les sondes en place :

```powershell
kubectl apply -f manifestes/
kubectl rollout status deployment/back
kubectl rollout status deployment/front
kubectl describe deployment back         # lignes Liveness et Readiness
```

Expérience 1, la panne 4 avec les sondes :

```powershell
kubectl apply -f pannes/panne-5.yaml
kubectl get pods -l app=back             # attendre 30 s, et comparer avec la panne 4
kubectl describe pod <nom du nouveau pod>     # les Events
curl.exe http://192.168.56.12/api/
kubectl apply -f manifestes/             # réparer
```

Expérience 2, une app gelée. Sous Windows, laisser ouvert `kubectl get pods -l app=back -w`. Dans la VM :

```bash
# Met en pause le plus ancien processus du back : il existe toujours, mais ne répond plus
sudo kill -STOP $(pgrep -o -f '^node index.js')
```

Rien à réparer : observer pendant environ une minute et demie.

À retenir :

- **Expérience 1** : le mauvais pod reste à `0/1`, les 3 bons pods sont conservés et `/api/` répond. La même
  erreur, sans sonde (panne 4), avait remplacé les 3 bons pods.
- **Expérience 2** : le pod gelé est relancé tout seul. Son nom ne change pas, `RESTARTS` augmente.
- Conteneur **relancé** : même pod, même nom (kubelet). Pod **remplacé** : nouveau nom (ReplicaSet).
- Relancer répare une app bloquée, pas une mauvaise configuration.
- Dans les Events, `connection refused` : rien n'écoute sur ce port. `context deadline exceeded` : l'app
  ne répond pas à temps.

Vérifié : back à 3/3 et front à 2/2 avec leurs sondes, les deux expériences ont donné le résultat attendu, et
le cluster correspond aux fichiers (`kubectl diff -f manifestes/` ne montre rien).

### Si ça bloque

| Symptôme | Où chercher |
| --- | --- |
| `ErrImagePull`, `ImagePullBackOff` | `describe pod` : nom ou tag de l'image, import dans k3s |
| `CrashLoopBackOff` | `logs`, avec `--previous` si besoin |
| `Running` mais `0/1` | `describe pod` : message de la readinessProbe |
| `Running`, `1/1`, mais l'app ne répond pas | Endpoints du Service, puis ports, puis logs du front et du back |
| `localhost:8080` refusé | `$env:KUBECONFIG` absent de ce terminal |

## Étape 7 : nouvelle version et retour en arrière

Trois parties, avec un arrêt après chacune :

- [x] 7A : construire l'image 1.1 et l'apporter à k3s
- [x] 7B : déployer la 1.1, sans coupure
- [x] 7C : revenir à la 1.0, puis remettre la 1.1

La version 1.1 du back écrit une ligne de log par requête reçue et répond `hello i am backend 1.1`. Son code
est dans `../vagrantDockerCompose/back/index.js`.

### 7A. Construire l'image 1.1

Une image est **figée** : on ne modifie pas la 1.0, on construit la 1.1 à côté. k3s garde les deux, et c'est ce
qui rendra le retour en arrière possible.

Dans la VM (`vagrant ssh`) :

```bash
grep 1.1 /app/back/index.js                    # la VM voit bien le nouveau code
docker build -t testk3s-back:1.1 /app/back
docker save testk3s-back:1.1 | sudo k3s ctr images import -
sudo k3s crictl images | grep testk3s-back     # 1.0 ET 1.1
```

Sous Windows :

```powershell
curl.exe http://192.168.56.12/api/             # toujours sans "1.1"
```

Importer n'est pas déployer : l'état voulu, enregistré dans k3s, demande encore la 1.0.

`CACHED` pendant le build : Docker réutilise une couche déjà construite. Dès qu'une couche change, **toutes les
suivantes** sont refaites. On place donc en haut du Dockerfile ce qui change rarement (les dépendances), et en bas
ce qui change souvent (le code).

Vérifié : `testk3s-back:1.0` et `testk3s-back:1.1` sont dans k3s, avec des identifiants différents.

### 7B. Déployer la 1.1

Fichier modifié : `manifestes/back-deployment.yaml` (tag `1.1`, `strategy` écrite et commentée, annotation
`kubernetes.io/change-cause`).

Sous Windows, depuis `vagrantK3s/`. Terminal 1, à laisser tourner (Ctrl+C pour arrêter) :

```powershell
# Appelle l'app environ 3 fois par seconde, et affiche la réponse et le code HTTP
while ($true) { curl.exe -s -m 2 -w " %{http_code}\n" http://192.168.56.12/api/; Start-Sleep -Milliseconds 300 }
```

Terminal 2 :

```powershell
$env:KUBECONFIG = "$PWD\kubeconfig\config"
kubectl apply -f manifestes/back-deployment.yaml
kubectl rollout status deployment/back
kubectl get replicasets -l app=back -o wide     # celui de la 1.1 à 3 pods, les anciens à 0
kubectl logs -l app=back --prefix -f            # une ligne par requête, sans les sondes
```

Attendu : les deux réponses se mélangent un moment, puis seulement `1.1`, toujours avec le code `200`. Les anciens
pods restent environ 30 s en `Terminating`, car `index.js` ne gère pas le signal d'arrêt.

À retenir : pendant la mise à jour, les deux versions répondent **en même temps**. Elles doivent donc être
compatibles entre elles.

Vérifié : 3 pods en 1.1, que des `200` pendant la mise à jour, une ligne de log par requête et aucune sonde dans les
logs. L'ancien ReplicaSet de la 1.0 est à 0 pod.

### 7C. Revenir en arrière

Un ReplicaSet à 0 pod est une **recette gardée de côté** : le modèle de pod d'une ancienne version. Revenir en
arrière, c'est lui redemander 3 pods. Ce sont de nouveaux pods, pas les anciens redémarrés.

L'historique contient aussi les pannes de l'étape 6 : une révision n'est donc pas forcément une bonne version. Au
moment de la 7B, la bonne 1.0, avec ses sondes, est la révision **12**.

Terminal 1 : la même boucle. Terminal 2 :

```powershell
kubectl rollout history deployment/back                  # contient aussi les pannes de l'étape 6
kubectl rollout history deployment/back --revision=<N>   # vérifier l'image ET les sondes avant de revenir
kubectl rollout undo deployment/back --to-revision=<N>
kubectl rollout status deployment/back
```

Constater l'écart entre le fichier et le cluster, dans la VM (sous Windows, `kubectl diff` a besoin d'un programme
`diff`, qui n'est pas dans le PATH) :

```bash
sudo kubectl diff -f /vagrant/manifestes/       # le fichier dit 1.1, le cluster 1.0
```

Puis, sous Windows, remettre la 1.1 :

```powershell
kubectl apply -f manifestes/
```

À retenir :

- Le retour est rapide : l'ancien ReplicaSet existe encore, à 0 pod, et l'image 1.0 est toujours dans k3s.
- `undo` est un geste d'urgence : il ne modifie pas le fichier, et le prochain `apply` redéploie la 1.1. Pour un
  retour durable, corriger le manifeste (ou `git revert`), puis refaire `apply`.
- `undo` ramène le modèle des pods, pas le reste : les données d'une base, par exemple, ne reviennent pas.
- Une révision réutilisée change de numéro : la 12 est devenue la 14, puis la 13 est devenue la 15. Le numéro le
  plus haut est toujours la version actuelle.

Vérifié : retour à la 1.0, puis 1.1 remise avec `apply`. Back à 3/3 en 1.1, et `kubectl diff` ne montre rien.

### Conséquences de la 1.1

- La VM `testperso` garde l'ancien back jusqu'au prochain `docker compose up -d --build`.
- Les pannes 2, 4 et 5 visent l'image `1.0` : les rejouer changerait aussi la version.
- L'étape 8 (Ansible) devra construire et importer la `1.1`.

### Si ça bloque

| Symptôme | Cause probable |
| --- | --- |
| `grep` ne trouve rien | `index.js` non enregistré, ou `/app` non monté (`ls /app/back`) |
| `ErrImagePull`, `ImagePullBackOff` sur le nouveau pod | Image `1.1` absente de k3s : refaire 7A. Les anciens pods répondent encore |
| `rollout status` ne se termine pas | Le nouveau pod n'est pas prêt : `kubectl get pods`, puis `describe pod` |
| La réponse reste sans `1.1` après le déploiement | Image construite avant la modification du code : comparer avec `grep`, refaire 7A |
| `undo` ramène une version en panne | Mauvaise révision choisie : vérifier avec `--revision=<N>` |

## Étape 8 : tout automatiser avec Ansible

Trois parties, avec un arrêt après chacune :

- [x] 8A : k3s et le kubeconfig (`ansible/tasks/k3s.yml`, `ansible/tasks/kubeconfig.yml`)
- [x] 8B : les images et l'app (`ansible/tasks/images.yml`, `ansible/tasks/app.yml`)
- [x] 8C : la preuve, en repartant du snapshot `avant-k3s`

But : `vagrant provision` refait seul les étapes 2 à 7, et ne change rien quand tout est déjà en place.

### 8A. k3s et le kubeconfig

| Mot Ansible | Rôle | Exemple |
| --- | --- | --- |
| **Idempotence** | Relancer ne change que ce qui n'est pas dans l'état voulu | `changed=0` au deuxième passage |
| `register` | Garder le résultat d'une tâche | La version de k3s installée |
| `when` | Faire la tâche seulement si la condition est vraie | Installer k3s s'il est absent |
| `changed_when` | Dire si la tâche a modifié quelque chose | `false` pour une simple lecture |
| `notify` et **handler** | Réagir à un changement, et seulement dans ce cas | Redémarrer k3s si sa configuration a changé |

Sous Windows, depuis `vagrantK3s/` :

```powershell
vagrant snapshot save avant-ansible      # filet de sécurité
vagrant provision                        # 1er passage : configuration recopiée, k3s redémarré
vagrant provision                        # 2e passage : changed=0 attendu

$env:KUBECONFIG = "$PWD\kubeconfig\config"
kubectl config current-context           # testk3s
kubectl get nodes                        # Ready
git status                               # kubeconfig/ ne doit PAS apparaître
```

- Au premier passage, la configuration est recopiée parce qu'un commentaire de `k3s/config.yaml` avait changé
  depuis l'étape 2. Ansible compare le contenu entier du fichier : il ne sait pas que c'est un commentaire.
- `kubeconfig/config` est désormais écrit par Ansible : après une réinstallation de k3s, `vagrant provision` remplace
  les parties A et B de l'étape 3.
- Ce qui compte n'est pas que le fichier **existe**, mais que son **contenu** soit identique. Il existait déjà avant le
  premier passage, et il a quand même été recopié.

Vérifié : deux passages lancés par l'utilisateur. Configuration recopiée et k3s redémarré au premier seulement ;
kubeconfig généré utilisable depuis Windows, node `Ready`.

### 8B. Les images et l'app

| Mot Ansible | Rôle | Exemple |
| --- | --- | --- |
| `loop` et `item` | Répéter une tâche pour chaque élément d'une liste | Le back, puis le front |
| `command` ou `shell` | `command` lance un programme ; `shell` comprend aussi le `\|` | `docker save ... \| k3s ctr images import -` |
| `until`, `retries` | Réessayer jusqu'à ce que ce soit bon | Attendre que l'app réponde |

```powershell
vagrant provision                             # changed=0 : tout est déjà en place

kubectl scale deployment/back --replicas=1    # créer un écart à la main
kubectl get deployments                       # back 1/1
vagrant provision                             # "Appliquer les manifestes" : changed
kubectl get deployments                       # back 3/3
```

- Depuis la 9D, l'app est déployée avec Helm, et le tag est dans `chart/values.yaml`.
- Qui corrige quoi : un **pod supprimé** est remplacé par Kubernetes, tout seul. Un **Deployment modifié à la main**
  reste modifié jusqu'au prochain `apply`, car c'est l'état voulu lui-même qui a changé.

Vérifié : back passé de 3 à 1 pod à la main, puis remis à 3 par `vagrant provision` ; `/api/` répond.

### 8C. La preuve : repartir sans k3s

Le snapshot `avant-k3s` ramène la VM à la fin de l'étape 1 : Docker est là, mais ni k3s, ni images, ni app. Les fichiers
de `vagrantK3s/` sont sous Windows : ils ne reviennent pas en arrière.

```powershell
vagrant snapshot list                              # avant-ansible doit exister : c'est le retour possible
vagrant snapshot restore avant-k3s --no-provision  # --no-provision : ne pas lancer Ansible tout de suite

vagrant ssh -c "date"                              # heure UTC : 1 h de moins qu'en France l'hiver
vagrant ssh -c "systemctl is-active k3s"           # inactive : k3s n'est pas installé
curl.exe -m 5 http://192.168.56.12/api/            # échec attendu

vagrant provision                                  # k3s, kubeconfig, images, app : plusieurs minutes
vagrant provision                                  # changed=0

$env:KUBECONFIG = "$PWD\kubeconfig\config"
kubectl get nodes,deployments,services
curl.exe http://192.168.56.12/api/                 # hello i am backend 1.1
```

Puis ouvrir `http://192.168.56.12`, cliquer sur « Tester le backend », et se reconnecter à `testk3s` dans Freelens.

- Si `date` affiche encore la date du snapshot, attendre une minute et recommencer : avec une mauvaise heure, `apt` et
  HTTPS peuvent échouer.
- C'est un **nouveau cluster** : l'historique des versions est vide, et la 1.0 du back n'y est pas. `rollout undo` n'a
  donc rien à reprendre, et les pannes 2, 4 et 5, qui visent la `1.0`, donneraient `ErrImagePull`.
- Revenir à l'ancien cluster : `vagrant snapshot restore avant-ansible --no-provision`, puis `vagrant provision`, qui
  remet le bon kubeconfig.

À retenir :

- L'historique des versions est dans la base du cluster, pas dans les fichiers : il disparaît avec lui. La référence
  durable, c'est Git.
- Le handler est ignoré à la première installation : k3s démarre directement avec la bonne configuration.

Vérifié : tout est reconstruit en un seul `vagrant provision` (un peu plus de 5 minutes), rien n'est réinstallé ni
reconstruit au second. Back à 3/3, front à 2/2, `/api/` répond, Freelens reconnecté après l'avoir quitté complètement.

### Si ça bloque

| Symptôme | Cause probable |
| --- | --- |
| `FAILED - RETRYING` sur « Attendre que le node soit prêt » | Normal pendant un démarrage ; sinon `journalctl -u k3s` dans la VM |
| Une tâche est `failed` avec `censored` | `no_log` cache le détail : retirer cette ligne le temps de chercher, puis la remettre |
| `changed` à chaque passage | Tâche non idempotente : lire son nom dans la sortie |
| Échec sur « Attendre que tous les pods soient prêts » | Nouvelle version en panne : méthode de l'étape 6 |
| Freelens : `certificate signed by unknown authority`, alors que `kubectl` marche | Freelens garde l'ancien certificat en mémoire : le quitter **complètement** (icône près de l'horloge), puis le rouvrir |
| Échec sur « Vérifier l'adresse » | Adresse différente entre `group_vars/all.yml` et `k3s/config.yaml` |
| Code modifié, mais ancienne réponse | Tag non changé : rien n'a été construit |

## Étape 9 : empaqueter l'app avec Helm

Quatre parties, avec un arrêt après chacune :

- [x] 9A : écrire le chart et regarder ce qu'il produit, sans toucher au cluster (`chart/`)
- [x] 9B : confier l'app à Helm
- [x] 9C : nouvelle version et retour en arrière avec Helm
- [x] 9D : Ansible utilise Helm, et le tag n'est plus écrit qu'à un seul endroit

Le problème de départ : le tag d'une image est écrit dans le manifeste **et** dans `ansible/group_vars/all.yml`.

| Mot | Définition | Parallèle Docker |
| --- | --- | --- |
| **Helm** | Programme client, comme kubectl : remplit des modèles, puis envoie le résultat à l'API | Aucun direct |
| **Chart** | Le dossier qui décrit une app | Le dossier qui contient `docker-compose.yml` |
| **Template** | Un manifeste avec des trous : `{{ .Values.back.image }}` | Les `${...}` de `docker-compose.yml` |
| **Values** | Les valeurs qui remplissent les trous | Le fichier `.env` |
| **Release** | Une installation d'un chart dans le cluster, avec un nom et un historique | Un projet Compose |

### 9A. Le chart, sans toucher au cluster

```powershell
winget install -e --id Helm.Helm --source winget    # puis ouvrir un nouveau terminal
$env:KUBECONFIG = "$PWD\kubeconfig\config"
helm version

helm lint chart                                     # cherche les erreurs dans le chart
helm template app chart                             # affiche les manifestes, trous remplis
helm template app chart --set back.replicas=5       # --set : remplacer une valeur, pour cette commande

# Comparer au cluster, sans rien modifier : 4 fois "unchanged" attendu
helm template app chart --output-dir rendu
kubectl apply --dry-run=server -R -f rendu

helm list -A                                        # une release existe déjà : celle de k3s
```

`app` est le nom de la release. `rendu/` est ignoré par Git, et peut être supprimé.

`manifestes/` reste la référence pour l'instant : modifier le chart ne change encore rien au cluster.

### 9B. Confier l'app à Helm

Helm refuse de prendre un objet qu'il n'a pas créé : il pourrait écraser le travail d'un autre. On supprime donc l'app,
puis Helm la recrée. Elle est coupée environ une minute ; elle ne contient aucune donnée à perdre.

```powershell
helm install app chart                       # refus attendu : lire le message
kubectl delete -f manifestes/                # supprime les 2 Deployments et les 2 Services
kubectl get deployments,services             # il ne reste que le Service "kubernetes"

helm install app chart                       # STATUS: deployed, REVISION: 1
kubectl rollout status deployment/back
kubectl rollout status deployment/front
curl.exe http://192.168.56.12/api/           # hello i am backend 1.1

helm list                                    # la release "app"
helm get manifest app                        # ce que Helm a envoyé
kubectl get deployment back --show-labels    # app.kubernetes.io/managed-by=Helm
```

Jusqu'à la 9D, ne plus lancer `kubectl apply -f manifestes/` ni `vagrant provision` : les deux appliqueraient les anciens
manifestes par-dessus ceux de Helm.

À retenir :

- Helm garde la copie des manifestes envoyés dans un **Secret** par révision (`kubectl get secrets -l owner=helm`).
  C'est cette liste que `helm uninstall app` suit, sans avoir besoin des fichiers.
- Les marques (`managed-by`, `meta.helm.sh/release-name`) servent à vérifier à qui appartient un objet.
- Helm n'agit que quand on le lance. Remplacer un pod disparu reste le travail de Kubernetes.

Vérifié : release `app` en révision 1, back à 3/3, front à 2/2, `/api/` répond.

### 9C. Mettre à jour et revenir en arrière

Une mise à jour réussie : dans `chart/values.yaml`, passer `front.replicas` de 2 à 4.

```powershell
helm upgrade app chart                       # REVISION: 2
kubectl get deployments                      # front 4/4, back non touché
helm history app
```

Une mauvaise version : dans `chart/values.yaml`, passer `back.image` à `testk3s-back:1.2`, qui n'existe pas.

```powershell
helm upgrade app chart                       # REVISION: 3, STATUS: deployed... vraiment ?
kubectl get pods -l app=back                 # 3 anciens pods Running, 1 nouveau en échec
curl.exe http://192.168.56.12/api/           # l'app répond encore
helm history app

helm rollback app 2                          # revenir à la révision 2
kubectl rollout status deployment/back
kubectl get deployments                      # back 3/3, front 4/4
helm history app                             # une révision 4 : "Rollback to 2"
```

Le retour en arrière ne modifie pas les fichiers : remettre `back.image` à `testk3s-back:1.1` dans `values.yaml`.

- `STATUS: deployed` veut dire « Kubernetes a accepté les manifestes », pas « l'app marche ». L'option `--wait` attend
  que les pods soient prêts, et signale un échec sinon.
- `kubectl rollout undo` ramène **un** Deployment ; `helm rollback` ramène **toute l'app**, Services compris.
- Éviter `--set` avec `upgrade` : la valeur n'est écrite dans aucun fichier, et on ne sait plus d'où elle vient.

Vérifié : mauvaise version annulée par `helm rollback app 2` (révision 4), back à 3/3 en 1.1, `/api/` répond.

### 9D. Ansible lance Helm

| Fichier | Contient | Lu par |
| --- | --- | --- |
| `ansible/group_vars/all.yml` | La machine : versions de k3s et de Helm, adresse | Ansible |
| `chart/values.yaml` | L'app : images, nombre de pods | Helm, et Ansible pour construire les images |

**1. Mettre le cluster en accord avec les fichiers**

```powershell
vagrant provision                        # helm installé dans la VM, front ramené de 4 à 2 pods
vagrant provision                        # changed=0
helm history app                         # une seule révision de plus
```

**2. Supprimer l'ancienne source**, une fois les deux passages réussis. Les explications sont maintenant dans
`chart/templates/`, et Git garde l'ancienne version.

```powershell
git rm -r manifestes
```

**3. Facultatif, pas encore fait : une version 1.2, avec un seul tag à changer**

Dans `../vagrantDockerCompose/back/index.js`, répondre `hello i am backend 1.2`. Dans `chart/values.yaml`, passer
`back.image` à `testk3s-back:1.2` et adapter `note`. Puis :

```powershell
vagrant provision                        # image construite, importée, déployée
curl.exe http://192.168.56.12/api/       # hello i am backend 1.2
helm history app
```

À retenir :

- Ansible ne lance `helm upgrade` que s'il y a une raison : chart modifié, ou cluster modifié à la main. Sinon,
  l'historique se remplirait de révisions identiques (Helm n'en garde que 10).
- `--force-conflicts` : après un `kubectl scale`, `helm upgrade` s'arrête sur un conflit, car un autre outil a changé la
  valeur. Cette option donne le dernier mot au chart. À la main aussi :
  `helm upgrade app chart --force-conflicts`.
- Les pannes de l'étape 6 ne se rejouent plus telles quelles : `manifestes/` n'existe plus, et plusieurs visent l'image
  `1.0`.
- Le snapshot `avant-ansible` contient une app installée sans Helm : après y être revenu, la supprimer avec
  `kubectl delete deployment,service back front` avant `vagrant provision`.

Vérifié : app déployée par Ansible avec Helm, front ramené de 4 à 2 pods, `manifestes/` supprimé, `/api/` répond.

## Étape 10 : construire et déployer avec Jenkins

**À faire.** Cinq parties, avec un arrêt après chacune. Les fichiers et les commandes exactes seront écrits au début de
chaque partie.

- [ ] 10A : lancer Jenkins dans la VM et découvrir l'interface
- [ ] 10B : un premier `Jenkinsfile`, qui vérifie le chart et construit les images
- [ ] 10C : trois pannes de build à diagnostiquer
- [ ] 10D : déployer dans k3s avec Helm, depuis Jenkins
- [ ] 10E : une mini-évolution faite par l'utilisateur, un test du back

But : savoir lire une chaîne Jenkins existante, trouver pourquoi un build échoue, et y faire une petite modification
sans risque. C'est ce que demande la maintenance d'une application.

Jenkins est un serveur qui lance des commandes à notre place quand le code change. Ces commandes sont déjà connues :
`docker build`, `helm upgrade`...

| Mot | Définition | Parallèle déjà vu |
| --- | --- | --- |
| **Jenkinsfile** | Le fichier qui décrit la chaîne, rangé dans Git | `playbook.yml` |
| **Job / pipeline** | La chaîne, vue dans Jenkins | Le playbook |
| **Build** | Une exécution, avec un numéro et ses logs | Un `vagrant provision` |
| **Stage / step** | Une étape / une commande | Un fichier de tâches / une tâche |
| **Agent** | La machine qui exécute | La VM |
| **Credentials** | Les mots de passe et clés, gardés par Jenkins | Le kubeconfig |

Ansible décrit un **état voulu** ; Jenkins **enchaîne des actions**, et s'arrête normalement à la première qui échoue.

### Choix proposés, à confirmer avant la 10A

| Sujet | Choix | Raison |
| --- | --- | --- |
| Emplacement | Conteneur Docker dans la VM `testk3s`, port 8080 | Rien à installer sous Windows, facile à supprimer |
| Mémoire de la VM | 6 Go au lieu de 4 | Jenkins s'ajoute à k3s et à Docker |
| Construction des images | Jenkins pilote le Docker de la VM | Simple, mais lui donne presque tous les droits sur la VM : en entreprise, on isole davantage |
| Style du Jenkinsfile | Déclaratif (`pipeline { ... }`) | Le plus courant ; à revoir si l'application du travail utilise `node { ... }` |
| Déclenchement | À la main, puis Jenkins interroge Git régulièrement | GitHub ne peut pas appeler une VM privée (pas de webhook) |

### 10A. Lancer Jenkins

- [ ] Prendre un snapshot `avant-jenkins`, puis passer la VM à 6 Go (`Vagrantfile`, `vagrant reload`)
- [ ] Lancer Jenkins, avec un volume pour garder ses données
- [ ] Ouvrir `http://192.168.56.12:8080` et créer le compte administrateur
- [ ] Créer un job très simple, le lancer, et lire ses logs (**Console Output**)
- [ ] Recréer le conteneur, et vérifier que le job est toujours là

### 10B. Un premier Jenkinsfile

- [ ] Donner à Jenkins l'accès au dépôt Git (un **credential** si le dépôt est privé)
- [ ] Écrire le `Jenkinsfile` : récupérer le code, `helm lint`, construire le back et le front
- [ ] Lancer le build, et repérer chaque stage dans les logs
- [ ] Faire démarrer un build après un `git push`

Jenkins lit le code dans **Git**, pas sur le PC : une modification ni committée ni poussée n'existe pas pour lui.

### 10C. Trois pannes de build

Comme à l'étape 6 : l'agent casse, l'utilisateur enquête, et la solution vient après.

| Question | Où regarder |
| --- | --- |
| Quel stage a échoué ? | La vue des stages du build |
| Quelle commande, et avec quel message ? | **Console Output** : chercher la **première** erreur, pas la dernière ligne |
| Qu'est-ce qui a changé depuis le dernier build réussi ? | **Changes**, et l'historique Git |
| Est-ce le code, la chaîne ou la machine ? | Relancer la même commande à la main dans la VM |

- [ ] Panne 1
- [ ] Panne 2
- [ ] Panne 3

### 10D. Déployer depuis Jenkins

- [ ] Importer les images dans k3s, puis lancer `helm upgrade`
- [ ] Donner à Jenkins l'accès au cluster avec un credential : jamais de kubeconfig dans Git ni dans les logs
- [ ] Attendre que les pods soient prêts : un build vert doit vouloir dire « l'app marche » (voir la 9C)
- [ ] Livrer la version 1.2 du back par un `git push` (l'exercice facultatif de la 9D)
- [ ] Revenir en arrière, avec `helm rollback` puis `git revert`

À décider à ce moment-là : Ansible et Jenkins sauraient tous les deux déployer l'app. Il faudra choisir qui le fait ;
par exemple, Ansible prépare la machine et Jenkins livre l'app.

### 10E. Mini-évolution : tester le back

L'utilisateur écrit, l'agent relit.

- [ ] Ajouter un stage qui démarre l'image du back, l'appelle, et échoue si la réponse est mauvaise
- [ ] Le placer **avant** le déploiement
- [ ] Livrer exprès un back cassé : le build doit échouer, et l'app continuer à répondre
- [ ] Nettoyer le conteneur de test, même en cas d'échec (`post { always { ... } }`)

## Commandes kubectl

Presque toutes les commandes ont la même forme :

```
kubectl  <verbe>  <type d'objet>  <nom>
kubectl  describe  deployment      back
```

Ces verbes marchent avec presque tous les types (`pod`, `node`, `deployment`, `service`, `namespace`...) :

| Verbe | Rôle | Exemple |
| --- | --- | --- |
| `get` | Lister | `kubectl get pods` |
| `describe` | Détailler, avec les Events | `kubectl describe service back` |
| `apply -f` | Créer ou modifier depuis un fichier | `kubectl apply -f manifestes/back-service.yaml` |
| `delete` | Supprimer | `kubectl delete pod <nom>` |

D'autres sont réservés à ce qui tourne ou se déploie :

| Verbe | Rôle | Exemple |
| --- | --- | --- |
| `logs` | Messages de l'application | `kubectl logs deployment/back` |
| `exec` | Lancer une commande dans un conteneur | `kubectl exec deployment/back -- ls` |
| `rollout` | Suivre une mise à jour | `kubectl rollout status deployment/back` |

Options utiles avec `get` :

| Option | Effet |
| --- | --- |
| `-A` | Tous les namespaces |
| `-n kube-system` | Un namespace précis |
| `-l app=back` | Seulement les objets qui portent ce label |
| `-o wide` | Plus de colonnes, dont l'IP et le node |
| `-w` | Suivre les changements en direct (Ctrl+C pour arrêter) |

Chaque objet ne montre que ce dont il est responsable :

| Commande | Ce qu'on y trouve |
| --- | --- |
| `kubectl describe deployment back` | Stratégie de mise à jour, nombre de pods voulu |
| `kubectl describe pod <nom>` | Image, état du conteneur, Events du pod |
| `kubectl describe service back` | Selector, IP, pods trouvés |

Pour retrouver le reste sans l'apprendre par cœur :

```powershell
kubectl api-resources                       # tous les types d'objets et leurs abréviations
kubectl get po,deploy,svc                   # abréviations : pods, deployments, services
kubectl explain deployment.spec.strategy    # documentation d'un champ de manifeste
kubectl get --help                          # exemples pour un verbe
```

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

Pendant l'étape 6 :

- [x] Events, et la méthode de diagnostic
- [x] Sondes (readinessProbe et livenessProbe)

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

**Reprise : étape 10A, lancer Jenkins.** Confirmer d'abord les choix proposés (Jenkins dans la VM `testk3s`, mémoire à
6 Go). Les étapes 1 à 9 sont terminées : l'app est déployée par Ansible avec Helm (révision 5, back 3/3 en 1.1,
front 2/2). La version 1.2 (9D, partie 3) n'est pas faite ; elle est reprise dans la 10D.
