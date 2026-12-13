
# commands a faire a chaque fois
minikube start
eval $(minikube -p minikube docker-env)  #  redirige docker ps sur le deamon de minikube
minikube tunnel

puis

minikube stop

 skaffold dev --cleanup=false --kube-context minikube-local --trigger=polling  # polling car fichiers sous windows , lien mal fait

puis test
minikube kubectl -- get services telnet-server # recup EXTERNAL-IP et PORT
puis
telnet  127.0.0.1 2323


# WSL2 (Windows Subsystem for Linux, version 2)
Comme je suis sous windows, j utilise WSL2 pour me retrouver dans un env linux sans virtualbox

# Cluster Kubernetes sous Windows (WSL2 + Minikube)

Ça y est, ton cluster Kubernetes fonctionne : le nœud `minikube` est en `Ready`. 🎉
Tu as maintenant exactement l'environnement que demande le livre, sous Windows, sans VM à gérer.

## Quelques réflexes pour la suite

- **Reprendre une session** : ouvre Ubuntu depuis le menu Démarrer. Si `kubectl` répond « connection refused », lance `minikube start` : minikube ne redémarre pas tout seul après un arrêt de Windows ou `wsl --shutdown`. Si Docker n'est pas démarré, lance d'abord `sudo service docker start`.
- **Arrêter proprement** : `minikube stop` libère la RAM. Le cluster et ses données sont conservés.
- **Tout remettre à zéro** si tu casses quelque chose pendant un exercice : `minikube delete`, puis `minikube start --driver=docker`.
- **Voir une application dans ton navigateur Windows** : `minikube service <nom> --url` ou `kubectl port-forward`, puis ouvre l'adresse `localhost` indiquée.
- **Fichiers** : travaille dans `~` (ton dossier personnel Linux), pas dans `/mnt/c/...`.


# Dans WSL2, tes disques Windows sont déjà montés sous /mnt/. Ton disque C: est accessible à /mnt/c/ :

cd /mnt/c/Users/Patrick
ls

Ton dossier de projet précédent se trouve donc par exemple à :

cd /mnt/c/Users/Patrick/DEV/2026/2026-11-devops

Quelques points utiles :

D:, E:, etc. : /mnt/d/, /mnt/e/, etc.
Espaces dans les noms : entoure le chemin de guillemets, cd "/mnt/c/Users/Patrick/Mes Documents".
Raccourci pratique : crée un lien depuis ton dossier personnel, par exemple ln -s /mnt/c/Users/Patrick/DEV ~/dev-windows, puis cd ~/dev-windows.
Ouvrir un dossier Linux dans l'Explorateur Windows : depuis Ubuntu, explorer.exe . ouvre le dossier courant. L'adresse \\wsl$\Ubuntu\home\patrick marche aussi depuis Windows.

Attention à la performance : lire et écrire dans /mnt/c/... est beaucoup plus lent que dans ton dossier Linux (~), surtout avec beaucoup de petits fichiers (Git, node_modules, etc.). Règle simple :

pour consulter des fichiers Windows de temps en temps (documents, PDF du livre), /mnt/c/ est parfait ;
pour travailler (exercices, fichiers YAML, dépôts Git), copie-les dans ~ et travaille là.

Pour copier un projet de Windows vers Linux :

cp -r /mnt/c/Users/Patrick/DEV/2026/2026-11-devops ~/devops
