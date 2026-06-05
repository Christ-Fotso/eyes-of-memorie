# Eyes of Memorie - Application de Partage Photo Collaboratif

**Eyes of Memorie** est une application web collaborative pour les mariages et événements. Elle permet de créer des albums partagés cloisonnés par événement, où les invités ne voient que les photos sur lesquelles ils apparaissent grâce à la reconnaissance faciale effectuée côté client (via TensorFlow face-api).

---

## Fonctionnalités Principales
1. **Gestion d'accès et comptes sécurisés** : Inscription et connexion avec chiffrement sécurisé (PBKDF2).
2. **Cloisonnement multi-événements** : Création d'événements avec code unique à 6 caractères (ex: `JULMAR`) et mot de passe de contribution (`JULMAR-SHARE`).
3. **Reconnaissance faciale & Galerie privée** : Chaque invité configure son profil et son visage, puis ne voit que les photos de l'événement où son visage est détecté.
4. **Console d'administration** : Téléchargement en masse, suppression de photos, promotion de contributeurs et statistiques.
5. **Téléchargement direct** : Les liens de téléchargement forcent l'enregistrement local de la photo au lieu de l'ouvrir dans le navigateur.
6. **Responsivité mobile-first** : Interface moderne, fluide et optimisée pour une utilisation sur smartphone et tablette (grilles fluides, barre de navigation adaptative, boutons d'action empilables).

---

## Structure Technique
* **Frontend** : React + Vite + Vanilla CSS.
* **Backend** : Node.js + Express.js.
* **Base de Données** : SQLite (persistance et intégrité relationnelle via clés étrangères).
* **IA & Détection** : `@vladmandic/face-api` (modèles chargés localement).

---

## Déploiement Production avec Docker & Compose

L'application est entièrement Dockerisée avec un build multi-étape basé sur `node:20-slim`. Pour garantir une compatibilité binaire à 100% sur toutes les distributions d'hébergement, le module `sqlite3` est compilé directement à partir des sources au sein de l'image.

### Déploiement rapide sur le VPS (Recommandé)

Créez un dossier dédié pour le projet sur votre serveur (ex: `~/eyes-of-memorie`) et ajoutez-y les deux fichiers suivants :

#### 1. `docker-compose.yml`
```yaml
version: '3.8'

services:
  eyes-of-memorie:
    image: christfotso/eyes-of-memorie:latest
    container_name: eyes-of-memorie
    restart: unless-stopped
    ports:
      - "${PORT:-5000}:5000"
    volumes:
      - /var/lib/eyes-of-memorie/database.db:/app/server/database.db
      - /var/lib/eyes-of-memorie/uploads:/app/server/uploads
    env_file:
      - .env
```

#### 2. `.env`
```env
PORT=5000
NODE_ENV=production
```

#### 3. Commandes de lancement
Avant le premier lancement, assurez-vous de créer les dossiers et fichiers hôtes persistants pour éviter que Docker ne les crée par erreur sous forme de répertoires :

```bash
# Préparer le stockage persistant sur l'hôte
sudo mkdir -p /var/lib/eyes-of-memorie/uploads
sudo touch /var/lib/eyes-of-memorie/database.db
sudo chmod -R 777 /var/lib/eyes-of-memorie

# Lancer le projet
docker compose pull
docker compose up -d
```

---

## Pipeline CI/CD (GitHub Actions)

Le projet inclut un workflow GitHub Actions complet défini dans `.github/workflows/docker-publish.yml`. Il est découpé en 3 jobs séquentiels lancés automatiquement à chaque commit poussé sur la branche `main` :

1. **`test`** : Valide le code en exécutant la suite de tests unitaires et vérifie la compilation du frontend React (`npm run build`).
2. **`build-and-push`** (dépend de `test`) : Compile l'image de production et la pousse sur **Docker Hub** dans le namespace `christfotso/eyes-of-memorie:latest`.
3. **`deploy`** (dépend de `build-and-push`) : Se connecte en SSH sur votre VPS pour s'y positionner (`cd ~/eyes-of-memorie`), télécharger l'image fraîchement créée (`docker compose pull`), et redémarrer l'application proprement (`docker compose up -d`).

> [!NOTE]
> Pour que le déploiement automatique fonctionne, assurez-vous d'avoir enregistré les secrets d'Actions suivants dans les paramètres de votre dépôt GitHub (`Settings > Secrets and variables > Actions`) :
> - `DOCKER_HUB_TOKEN` : Votre jeton d'accès Docker Hub.
> - `SSH_PRIVATE_KEY` : Clé SSH privée permettant au workflow de se connecter au VPS.
> - `VPS_IP` : Adresse IP publique de votre VPS.
> - `VPS_USER` : Nom de l'utilisateur système du VPS (ex: `arole`).
