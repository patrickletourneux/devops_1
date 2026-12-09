# Minikube et kubectl : aide-mémoire

## Commandes

```bash
minikube kubectl cluster-info

minikube kubectl -- explain deployment.metadata.labels
minikube kubectl create                                  # create
minikube kubectl apply                                   # (create if needed and) apply
minikube kubectl -- apply -f kubernetes/
minikube kubectl -- get deployments.apps telnet-server   # see deployments
minikube kubectl -- get pods -l app=telnet-server        # see pods
minikube kubectl -- get services -l app=telnet-server    # see services
```

## Les ressources d'un manifeste

| Ressource | Rôle |
|---|---|
| **Deployment** | Gère les Pods et les ReplicaSets : maintient l'état décrit dans le manifeste. |
| **Pod** | La plus petite brique de Kubernetes. |
| **ReplicaSet** | Maintient un nombre fixe de Pods identiques. |
| **StatefulSet** | Gère les applications avec état (par exemple une base de données). |
| **Service** | Expose des applications qui tournent dans un Pod ou un groupe de Pods, dans le cluster ou sur Internet. |
| **Volumes** | Permettent aux conteneurs de partager et de stocker des données. |
| **ConfigMaps** | Permettent de monter des fichiers de configuration non sensibles dans un conteneur. |
| **Namespace** | Permet de diviser un cluster en plusieurs clusters virtuels plus petits. |

## Hiérarchie

```
Deployment
└── ReplicaSet
    └── Pod
```
