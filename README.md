# Eyes of Memorie - Application de Partage Photo Collaboratif

**Eyes of Memorie** est une application web collaborative pour les mariages et événements. Elle permet de créer des albums partagés cloisonnés par événement, où les invités ne voient que les photos sur lesquelles ils apparaissent grâce à la reconnaissance faciale effectuée côté client (via TensorFlow face-api).

---

## Fonctionnalités Principales
1. **Gestion d'accès et comptes sécurisés** : Inscription et connexion avec chiffrement sécurisé (PBKDF2).
2. **Cloisonnement multi-événements** : Création d'événements avec code unique à 6 caractères (ex: `JULMAR`) et mot de passe de contribution (`JULMAR-SHARE`).
3. **Reconnaissance faciale & Galerie privée** : Chaque invité configure son profil et son visage, puis ne voit que les photos de l'événement où son visage est détecté.
4. **Console d'administration** : Téléchargement en masse, suppression de photos, promotion de contributeurs et statistiques.
5. **Téléchargement direct** : Les liens de téléchargement forcent l'enregistrement local de la photo au lieu de l'ouvrir dans le navigateur.

---

## Structure Techniques
* **Frontend** : React + Vite + Vanilla CSS.
* **Backend** : Node.js + Express.js.
* **Base de Données** : SQLite (persistance et intégrité relationnelle via clés étrangères).
* **IA & Détection** : `@vladmandic/face-api` (modèles chargés localement).

---

## Déploiement Production avec Docker

L'application est entièrement Dockerisée avec un build multi-étape léger (`node:20-slim`). Le conteneur compile le frontend React et fait tourner le serveur Express.

### Prérequis
* Docker Desktop démarré sur votre machine.

### 1. Construction de l'image Docker locale
Pour construire l'image Docker de l'application :
```bash
docker build -t eyes-of-memorie:latest .
```

### 2. Lancement du Conteneur (avec persistance des données)
Pour garantir que vos photos téléversées et votre base de données SQLite ne soient pas perdues à l'arrêt ou à la mise à jour du conteneur, vous devez monter des volumes persistants sur votre machine hôte :

```bash
docker run -d -p 5000:5000 \
  --name eyes-of-memorie \
  -v /chemin/vers/votre/base/database.db:/app/server/database.db \
  -v /chemin/vers/vos/uploads:/app/server/uploads \
  eyes-of-memorie:latest
```

---

## Intégration Continue (CI/CD) et Publication en Ligne

Le projet inclut un workflow GitHub Actions préconfiguré dans le dossier `.github/workflows/docker-publish.yml`.

### Publication automatique sur Docker Hub :
À chaque fois que vous poussez des commits sur la branche principale (`main` ou `master`) de votre dépôt GitHub, les étapes suivantes s'exécutent automatiquement :
1. Récupération du code.
2. Construction de l'image Docker.
3. Publication de la dernière image Docker sur **Docker Hub** dans le namespace `christfotso/eyes-of-memorie`.

> [!NOTE]
> Pour que le workflow fonctionne, vous devez ajouter un secret nommé `DOCKER_PASSWORD` (contenant votre token d'accès Docker Hub) dans les paramètres de votre dépôt GitHub (`Settings > Secrets and variables > Actions`).

Vous pouvez ensuite télécharger et lancer cette image depuis n'importe quel serveur en ligne avec la commande :
```bash
docker pull christfotso/eyes-of-memorie:latest
```

Et la faire tourner avec persistance :
```bash
docker run -d -p 5000:5000 \
  --name eyes-of-memorie \
  -v /chemin/vers/votre/base/database.db:/app/server/database.db \
  -v /chemin/vers/vos/uploads:/app/server/uploads \
  christfotso/eyes-of-memorie:latest
```
