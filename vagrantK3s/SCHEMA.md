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
