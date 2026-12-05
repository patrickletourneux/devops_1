# Ansible : playbook, tasks et modules

## Le playbook

Un playbook définit les hôtes ciblés et appelle des tasks.

```yaml
- name: Provision VM
  hosts: all
  become: yes
  become_method: sudo
  remote_user: ubuntu

  tasks:
    - import_tasks: chapter2/pam_pwquality.yml
    # ... autres imports

  handlers:
    - import_tasks: handlers/restart_ssh.yml
```

## Une task

Une task a un `name` et utilise un module.

```yaml
- name: toto
  module:
    parametre: valeur
```

`module` et `parametre` sont à remplacer par un vrai module et ses paramètres.

## Les modules

| Module | Rôle |
|---|---|
| `package` | Installer ou supprimer un paquet |
| `lineinfile` | Gérer une ligne dans un fichier |
| `user` | Gérer les utilisateurs |
| `group` | Gérer les groupes |
| `file` | Gérer fichiers, dossiers, liens et permissions |
| `copy` | Copier un fichier vers l'hôte distant |
| `template` | Générer un fichier à partir d'un template Jinja2 |
| `authorized_key` | Gérer les clés SSH autorisées (collection `ansible.posix`) |
| `blockinfile` | Gérer un bloc de lignes dans un fichier |
| `service` | Gérer un service |
| `systemd` | Gérer un service ou une unité systemd |
| `set_fact` | Définir une variable pendant l'exécution |

## Les options d'une task

| Option | Rôle |
|---|---|
| `notify` | Déclencher un handler si la task a modifié quelque chose |
| `loop` | Répéter la task pour chaque élément d'une liste |

### Exemple avec `loop`

```yaml
- name: Installer des paquets
  package:
    name: "{{ item }}"
    state: present
  loop:
    - vim
    - curl
```

### Exemple avec `notify`

```yaml
- name: Désactiver la connexion SSH root
  lineinfile:
    path: /etc/ssh/sshd_config
    regexp: '^#?PermitRootLogin'
    line: 'PermitRootLogin no'
  notify: Restart SSH
```

Le handler correspondant, dans `handlers/restart_ssh.yml` :

```yaml
- name: Restart SSH
  service:
    name: ssh
    state: restarted
```
