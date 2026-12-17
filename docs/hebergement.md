# Mettre l'application en ligne pour l'école

L'application tourne sur un ordinateur de l'auto-école. Tailscale Funnel lui donne une adresse en `https://`, pour que l'équipe et les élèves s'y connectent depuis leur téléphone. Les données restent sur cet ordinateur : la connexion est chiffrée jusqu'à lui.

Ce guide est écrit pour la personne qui installe. Comptez une heure.

## Ce qu'il faut

- Un ordinateur sous **Windows 10 ou 11**, allumé en permanence et relié à Internet.
- Un compte Windows **administrateur** sur cet ordinateur.
- **Node.js 24** ([nodejs.org](https://nodejs.org)) et **Git** ([git-scm.com](https://git-scm.com)).
- Un compte **Tailscale** au nom de l'école. Pour une entreprise, il faut l'offre **Standard** (environ 8 $ par mois pour un utilisateur) : l'offre gratuite est réservée à un usage non commercial.

## 1. Installer l'application

Dans PowerShell :

```powershell
cd C:\
git clone https://github.com/ymhamdi/AutoEcoleAnis.git
cd AutoEcoleAnis
npm install
npm run build
```

Le dépôt est privé : Git demande de se connecter avec un compte GitHub qui y a accès.

## 2. Créer le compte du gérant

```powershell
npm run ecole:compte
```

La commande demande l'e-mail et le nom du gérant, puis affiche un mot de passe **une seule fois**. Notez-le.

La base de l'école (`data\ecole.db`) est **vide** : aucun élève ni compte de démonstration. La démonstration (`npm run dev`) garde sa propre base et ne va jamais en ligne.

## 3. Essayer

```powershell
npm run ecole
```

Ouvrez <http://localhost:3080/login/gerant> sur cet ordinateur et connectez-vous. Changez tout de suite le mot de passe (icône de clé en haut). Arrêtez ensuite avec `Ctrl+C`.

L'application n'écoute que cet ordinateur : les autres ordinateurs de l'école passeront aussi par l'adresse `https://`.

## 4. Démarrer avec Windows

Dans PowerShell ouvert **en administrateur**, dans le dossier de l'application :

```powershell
powershell -ExecutionPolicy Bypass -File scripts\ecole-windows.ps1
```

L'application démarre alors avec Windows, même si personne n'ouvre de session, et repart dans les 5 minutes si elle s'arrête. Ses messages vont dans `data\journal.txt`.

Empêchez la mise en veille de l'ordinateur :

```powershell
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
```

## 5. L'ouvrir sur Internet avec Tailscale Funnel

1. Installez Tailscale pour Windows ([tailscale.com/download](https://tailscale.com/download)) et connectez-vous avec le compte de l'école.
2. Laissez Tailscale connecté sans session ouverte : clic droit sur l'icône Tailscale près de l'horloge, **Preferences**, **Run unattended**, puis **Yes**. Ou, en administrateur : `tailscale set --unattended=true`.
3. Dans la console Tailscale (<https://login.tailscale.com/admin/machines>), renommez l'ordinateur, par exemple `ecole`. Le nom fait partie de l'adresse.
4. Ouvrez l'application sur Internet :

   ```powershell
   tailscale funnel --bg 3080
   ```

   La première fois, Tailscale affiche un lien pour activer HTTPS et Funnel : ouvrez-le et acceptez. Le réglage reste actif après un redémarrage.
5. `tailscale funnel status` affiche l'adresse publique, de la forme `https://ecole.<nom-de-votre-réseau>.ts.net`. Elle peut mettre jusqu'à 10 minutes à fonctionner. Ouvrez-la sur un téléphone, en 4G : la page de connexion doit s'afficher.

Pour fermer l'accès depuis Internet : `tailscale funnel reset`.

À savoir : Funnel est encore en version bêta chez Tailscale, et son débit est limité. Pour une auto-école, c'est largement suffisant.

## 6. Premiers pas dans l'application

1. Le gérant ajoute l'équipe : **Moniteurs**, puis **Comptes de l'équipe**. Chaque personne reçoit un mot de passe créé par l'application, affiché une seule fois, qu'elle peut changer ensuite.
2. Il ajoute les **véhicules**, avec leur assurance et leur visite technique.
3. Le secrétariat inscrit les **élèves**. Avec un e-mail, l'élève reçoit son accès.
4. Envoyez à chacun l'adresse `https://` de l'étape 5.

L'adresse est publique : n'importe qui peut afficher la page de connexion. Après 5 mauvais mots de passe pour un compte, l'application bloque les essais depuis cette connexion pendant 15 minutes au plus.

## Sauvegardes

- Une copie de la base est faite **chaque jour**, et à chaque démarrage, dans `data\sauvegardes`. Les **30** dernières sont gardées.
- Le gérant voit la date de la dernière copie en bas de sa **Vue d'ensemble**. Si elle date de plus d'un jour, un avertissement s'affiche.
- Ces copies sont sur le même ordinateur : s'il est volé ou tombe en panne, elles disparaissent avec lui. Le gérant télécharge donc régulièrement une copie (**Télécharger une copie**, dans la même carte) et la garde ailleurs, sur une clé USB par exemple. Ce fichier contient tous les dossiers des élèves : il ne doit être envoyé à personne.
- Pour mettre les copies sur un autre disque, définissez la variable d'environnement **système** `BACKUP_DIR` (par exemple `D:\Sauvegardes Anis`), puis redémarrez l'ordinateur.

### Remettre une copie en place

Dans PowerShell **en administrateur**, dans le dossier de l'application :

```powershell
Disable-ScheduledTask -TaskName "Auto Ecole Anis"
Stop-ScheduledTask -TaskName "Auto Ecole Anis"
npm run ecole:restaurer -- data\sauvegardes\ecole-2027-01-15.db
Enable-ScheduledTask -TaskName "Auto Ecole Anis"
Start-ScheduledTask -TaskName "Auto Ecole Anis"
```

La base actuelle n'est pas effacée : elle est mise de côté dans `data\sauvegardes`, sous le nom `avant-restauration-…`. Tout le monde doit se reconnecter.

Sur un **nouvel ordinateur** : refaites les étapes 1, 4 et 5, puis restaurez la copie gardée sur la clé USB. L'étape 2 n'est pas nécessaire : les comptes sont dans la copie.

## Mettre à jour l'application

Dans PowerShell **en administrateur**, dans le dossier de l'application :

```powershell
Disable-ScheduledTask -TaskName "Auto Ecole Anis"
Stop-ScheduledTask -TaskName "Auto Ecole Anis"
git pull
npm install
npm run build
Enable-ScheduledTask -TaskName "Auto Ecole Anis"
Start-ScheduledTask -TaskName "Auto Ecole Anis"
```

Une copie de la base est faite au démarrage, avant que la nouvelle version ne la mette à jour.

## En cas de problème

| Problème | Que faire |
|---|---|
| Le gérant a oublié son mot de passe | `npm run ecole:compte -- son@email.tn Prénom` donne un nouveau mot de passe. Les autres comptes sont réinitialisés par le gérant, dans **Comptes de l'équipe**. |
| L'adresse `https://` ne répond plus | Vérifiez que l'ordinateur est allumé, que <http://localhost:3080> répond, puis `tailscale funnel status`. |
| L'application ne démarre pas | Lisez la fin de `data\journal.txt`. |
| Ne plus démarrer avec Windows | `powershell -ExecutionPolicy Bypass -File scripts\ecole-windows.ps1 -Retirer`, en administrateur. |
