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
minikube kubectl -- delete pod <telnet-server-775769766-2bmd5> # delete a pod

minikube kubectl -- get services -l app=telnet-server    # see services

minikube tunnel # expose your LoadBalancer

Service outside the Kubernetes cluster.

minikube kubectl -- get services telnet-server # get the new external IP address and port for the LoadBalancer Service

minikube kubectl -- get endpoints -l app=telnet-server

telnet 10.105.187.105 2323 # EXTERNAL-IP PORT # access to the service from external
minikube kubectl -- scale deployment telnet-server --replicas=3

minikube kubectl -- logs <telnet-server-775769766-rdg5w>
minikube kubectl -- logs -l app=telnet-server --all-containers=true --prefix=true

minikube kubectl -- rollout history deployment telnet-server

```
## manifeste

Un manifeste est un fichier (en général en YAML) qui décrit ce que tu veux dans le cluster. Tu ne dis pas à Kubernetes « lance ce conteneur », tu lui dis « voici l'état que je veux » : il se charge de l'atteindre et de le maintenir. Tu l'envoies avec kubectl apply -f.

Les fichiers

Dans ton livre, la commande kubectl apply -f kubernetes/ applique tous les fichiers du dossier kubernetes/. On y trouve en général un fichier par ressource :


 * deployment.yaml    # décrit les pods à faire tourner (image, nombre de copies)
* service.yaml       # décrit comment les atteindre (port

```apiVersion: apps/v1        # la version de l'API Kubernetes pour ce type
kind: Deployment           # le type de ressource
metadata:                  # son identité : nom, étiquettes (labels)
  name: telnet-server
  labels:
    app: telnet-server
spec:                      # l'état voulu, qui dépend du type
  ```

Les labels (app: telnet-server) relient les ressources entre elles : le Service trouve les pods grâce à eux, et c'est ce qui fait marcher tes commandes get pods -l app=telnet-server.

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
