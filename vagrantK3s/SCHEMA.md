# Schéma : les outils du projet et leur imbrication

## Qui est dans quoi

```
PC WINDOWS
│
├── Git ............ garde l'historique des fichiers
├── Vagrant ........ crée et pilote la VM (Vagrantfile)
├── kubectl ........ ┐
├── Helm ........... ├─ clients : parlent à l'API de k3s (port 6443)
├── Freelens ....... ┘
├── Navigateur ..... ouvre l'app (port 80)
│
└── VirtualBox ..... fait tourner la VM
    │
    └── VM testk3s (Ubuntu, 192.168.56.12)
        │
        ├── Ansible ... installe et enchaîne tout (playbook.yml)
        ├── Helm ...... le même outil, lancé ici par Ansible
        ├── Docker .... CONSTRUIT les images (Dockerfile)
        │
        └── k3s = Kubernetes, FAIT TOURNER l'app
            ├── API ............. reçoit les demandes
            ├── base de données . garde l'état voulu
            ├── CoreDNS ......... traduit le nom "back" en IP
            └── containerd ...... lance les conteneurs
                ├── pods front (nginx)
                └── pods back  (Node / Express)
```

Le nombre de pods est dans `chart/values.yaml`.

## Qui lance qui, avec `vagrant provision`

```
Vagrant ──> Ansible ──┬─ 1. installe Docker, k3s et Helm
                      │
                      ├─ 2. Docker ──> image ──> stock de k3s
                      │     (seulement si k3s n'a pas encore ce tag)
                      │
                      └─ 3. Helm ──> API de k3s ──> Deployment
                            ▲                          │
                            │                      ReplicaSet
                   templates/ + values.yaml            │
                                                      Pods
```

## Le trajet d'un clic sur « Tester le backend »

```
Navigateur ──> Service front:80 ──> pod nginx ──> Service back:3000 ──> pod Express
```

C'est la route 2 ci-dessous. La route 1 appelle le back directement, sans passer par le front.

Les IP des pods (`10.42.0.x`) sont des exemples : elles changent à chaque remplacement. Celles des Services
(`10.43.x.x`) restent les mêmes tant que le Service n'est pas supprimé. Pour voir les adresses actuelles :

```powershell
kubectl get service             # IP des Services
kubectl get pods -o wide        # IP des pods
```

### Route 1 : `http://192.168.56.12:3000/`, le back en direct

```
PC WINDOWS
│  Navigateur :  GET /
│     ▼
│  Carte réseau VirtualBox de Windows                   192.168.56.1
└─────┼──────────────────────────────────────────────────────────────
      │  réseau privé VirtualBox                        192.168.56.0/24
┌─────┼──────────────────────────────────────────────────────────────
│     ▼
│  VM testk3s, carte eth1                               192.168.56.12
│     ▼
│  Service "back", port 3000                            10.43.119.206
│     │   des règles iptables dans le noyau, pas un programme :
│     │   tire au sort un des 3 pods
│     ▼
│  cni0, le switch virtuel des pods                     10.42.0.1
│     ├──> pod back   10.42.0.37:3000  ┐
│     ├──> pod back   10.42.0.39:3000  ├─ UN SEUL reçoit l'appel
│     └──> pod back   10.42.0.43:3000  ┘
│                ▼
│          Express répond « hello i am backend 1.1 »
└────────────────────────────────────────────────────────────────────
```

### Route 2 : `http://192.168.56.12/api/`, en passant par le front

Sans port dans l'adresse, le navigateur utilise le port 80.

```
PC WINDOWS
│  Navigateur :  GET /api/
│     ▼
│  Carte réseau VirtualBox de Windows                   192.168.56.1
└─────┼──────────────────────────────────────────────────────────────
      │  réseau privé VirtualBox                        192.168.56.0/24
┌─────┼──────────────────────────────────────────────────────────────
│     ▼
│  VM testk3s, carte eth1                               192.168.56.12
│     │
│ ════╪═════════ TRAJET 1 : du navigateur à nginx ══════════════════
│     ▼
│  Service "front", port 80                             10.43.134.154
│     │   tire au sort un des 2 pods
│     ├──> pod front  10.42.0.42:80  ┐ UN SEUL
│     └──> pod front  10.42.0.45:80  ┘ reçoit l'appel
│                ▼
│          nginx lit l'adresse demandée :
│             /api/...  ──> transmettre à http://back:3000/
│             le reste  ──> servir les fichiers React (fin du trajet)
│                │
│ ═══════════════╪═══ TRAJET 2 : de nginx à Express ════════════════
│                │   nouvelle requête :  GET /     (« /api » est retiré)
│                ▼
│  Service "back", port 3000                            10.43.119.206
│     │   tire au sort un des 3 pods
│     ├──> pod back   10.42.0.37:3000  ┐
│     ├──> pod back   10.42.0.39:3000  ├─ UN SEUL reçoit l'appel
│     └──> pod back   10.42.0.43:3000  ┘
│                ▼
│          Express répond « hello i am backend 1.1 »
└────────────────────────────────────────────────────────────────────

RETOUR :  Express ──> nginx ──> navigateur
```

CoreDNS n'intervient pas à chaque appel : nginx lui demande l'IP de « back » une seule fois, à son démarrage.

### Comparer les deux routes pour dépanner

| `:3000/` | `/api/` | Où chercher |
| --- | --- | --- |
| répond | répond | tout va bien |
| répond | ne répond pas | le front, ou le lien entre nginx et le Service `back` |
| ne répond pas | ne répond pas | le back d'abord ; si `http://192.168.56.12/` ne répond pas non plus, la VM ou k3s |

## Chaque outil en une ligne

| Outil | Son rôle | Son fichier |
| --- | --- | --- |
| **VirtualBox** | Simule une machine | aucun |
| **Vagrant** | Décrit et pilote cette machine | `Vagrantfile` |
| **Ansible** | Installe ce qu'il faut dedans, dans l'ordre | `ansible/playbook.yml`, `ansible/group_vars/all.yml` |
| **Docker** | Transforme le code en image | `Dockerfile` du front et du back, dans `../vagrantDockerCompose` |
| **k3s** | Fait tourner les images et remplace les pods perdus | `k3s/config.yaml` |
| **Helm** | Remplit les manifestes, les envoie et garde l'historique | `chart/` |
| **kubectl** | Interroge ou modifie le cluster à la main | `kubeconfig/config` |
| **Freelens** | Montre le cluster dans une fenêtre | `kubeconfig/config` |
| **Git** | Garde l'historique de tous ces fichiers | `.gitignore` |

## L'idée à retenir

Chaque outil prépare le terrain du suivant :

> **Vagrant** crée la machine → **Ansible** l'équipe → **Docker** fabrique l'app → **Helm** la décrit →
> **Kubernetes** la maintient en vie.

Seul Kubernetes travaille **en permanence** sur l'app. Vagrant, Ansible et Helm font leur travail quand on les lance,
puis s'arrêtent.
