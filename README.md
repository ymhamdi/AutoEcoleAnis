<div align="center">

# Auto École Anis

### Trois examens. Un agenda. Aucun doublon.

L'application de gestion d'une auto-école tunisienne : séances, examens, véhicules, paiements et paie des moniteurs, avec un espace pour chaque rôle.

**Conçue pour Auto École Anis**

[Démarrage rapide](#démarrage-rapide) · [Essayez en 5 minutes](#essayez-en-5-minutes) · [Limites](#limites-assumées) · [Documentation](#documentation)

</div>

<p align="center">
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/readme/hero.jpg">
  <img src="assets/readme/tableau-de-bord-route.gif" width="88%" alt="Animation, vue du conducteur : le volant est le logo de l'auto-école, et les écrans du secrétariat, du moniteur, de l'étudiant et du gérant défilent comme des panneaux au bord de la route">
</picture>
</p>

<div align="center">

**4** espaces, un par rôle · **3** phases, chacune avec son examen · **5** catégories de permis · **504** vérifications automatiques · **0** service externe en marche

<sub>Chaque nombre a sa source dans <a href="docs/readme-facts.md">docs/readme-facts.md</a>. Les animations sont montées à partir de vraies captures, avec des données de démonstration.</sub>

</div>

---

## Deux élèves. Un moniteur. Dix heures.

Demain à 10:00, Thomas veut une leçon avec Karim, dans la Peugeot 208. Mais Léa a déjà Karim **et** la 208, de 10:00 à 12:00.

### Imaginez maintenant la même semaine sur papier.

- **Deux élèves** arrivent pour la même voiture.
- **Une assurance** a expiré, et personne ne l'a vu.
- **Un versement** n'a pas de reçu.
- **Les heures du moniteur** se recomptent à la main en fin de mois.

**Ici, la réservation est refusée avant d'exister, et le message nomme la séance qui gêne.**

---

## 01 · Trois phases. Trois examens.

Code, Parc, Conduite : chaque phase a ses séances et son examen officiel.

<img src="assets/readme/diagram-phases.svg" width="100%" alt="Schéma animé : une voiture passe trois étapes, Code, Parc et Conduite. Le feu est orange quand l'examen est programmé, vert quand il est réussi">

Le dossier montre où en est l'élève : ses examens, ses tests de code sur 30, ses heures de pratique et ses papiers.

<img src="assets/readme/dossier.jpg" width="100%" alt="Dossier d'une élève : statut des examens du code, du parc et de la conduite, puis sa progression, ses tests de code et les documents reçus">

La progression du code est la moyenne des **4** derniers tests. Elle passe à 100 % quand l'examen est réussi.

Un examen est *En attente*, *Programmé*, *Résultat à saisir*, *Réussi*, *Échoué* ou *Absent*. On ne peut pas réserver un examen déjà réussi, ni deux fois le même.

---

## 02 · Un créneau. Réservé une fois.

<table>
<tr>
<td width="50%" align="center"><img src="assets/readme/reservation-refusee.jpg" alt="Réservation de 10:00 refusée : moniteur et véhicule déjà pris par la leçon de Léa Bernard"><br><b>10:00 · refusé</b><br><sub>le moniteur et la voiture sont déjà pris</sub></td>
<td width="50%" align="center"><img src="assets/readme/reservation-acceptee.jpg" alt="Agenda après l'enregistrement de la même leçon à 12:00"><br><b>12:00 · accepté</b><br><sub>même moniteur, même voiture, juste après</sub></td>
</tr>
</table>

<img src="assets/readme/diagram-reservation.svg" width="100%" alt="Schéma animé : la leçon demandée à 10:00 est refusée, car le moniteur et le véhicule sont pris ; à 12:00, l'élève, le moniteur et le véhicule sont libres, elle est enregistrée">

| Vérifié avant d'enregistrer | Règle |
|---|---|
| Élève, moniteur, véhicule | aucun des trois ne peut avoir deux séances en même temps |
| Séance de Code | plusieurs élèves peuvent partager la même, avec un moniteur obligatoire |
| Véhicule | de la catégorie de l'élève ; « Automatique » prend le premier libre |
| Moniteur | seulement les catégories cochées sur sa fiche (voiture, poids lourd, bus) ; le Code reste ouvert à tous |

---

## 03 · Les papiers expirent. L'app prévient avant.

<img src="assets/readme/vehicules.jpg" width="100%" alt="Page Véhicules : visite technique et assurance de chaque véhicule, avec les jours restants">

Visite technique et assurance passent *À renouveler* à **30 jours** de l'échéance. Réserver une voiture dont les papiers auront expiré ce jour-là demande une confirmation.

Les pleins de carburant donnent le kilométrage et la consommation. Un relevé plus bas que le précédent est signalé.

---

## 04 · Chaque dinar a son reçu.

<img src="assets/readme/recu.jpg" width="100%" alt="Reçu numéroté affiché après l'enregistrement d'un paiement de 300 DT">

Chaque paiement reçoit un numéro (`2026-0001`) et un reçu imprimable. Une erreur s'annule avec un motif : le paiement reste visible, et son numéro ne resservira jamais.

### Et le tableau de bord suit.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/readme/espace-gerant.jpg">
  <img src="assets/readme/tableau-de-bord-vivant.gif" width="100%" alt="Animation : les cartes du tableau de bord du gérant se détachent, un reçu de 300 DT arrive, l'encaissé du mois passe de 1 200 à 1 500 DT et le reste à encaisser de 3 730 à 3 430 DT">
</picture>

<sub>300 DT encaissés pour Mehdi Gharbi. Encaissé ce mois : 1 200 → **1 500 DT**. Reste à encaisser : 3 730 → **3 430 DT**. Les chiffres viennent de deux captures, avant et après le paiement.</sub>

---

## 05 · Des heures. Une paie.

<table>
<tr>
<td width="50%" align="center"><img src="assets/readme/paie-avant.jpg" alt="Paie de novembre d'un moniteur, à régler : heures, taux, avance et net à payer"><br><b>Avant</b><br><sub>heures, taux, avance, net</sub></td>
<td width="50%" align="center"><img src="assets/readme/paie-apres.jpg" alt="La même paie une fois réglée"><br><b>Après</b><br><sub>le mois réglé ne change plus</sub></td>
</tr>
</table>

| Règle | Valeur |
|---|---|
| Séances C, CE et D | 8 DT/h |
| Autres séances, Code compris | 7 DT/h |
| Séance de Code en groupe | comptée une fois |
| Examens | non payés |
| Avances au-delà du salaire | reportées sur la paie suivante |

---

## 06 · Quatre espaces. Un rôle chacun.

<table>
<tr>
<td width="50%" align="center"><img src="assets/readme/espace-gerant.jpg" alt="Espace gérant : élèves, leçons, encaissements, reste à encaisser et charges"><br><b>Gérant</b><br><sub>l'activité, l'argent, toute l'équipe</sub></td>
<td width="50%" align="center"><img src="assets/readme/espace-secretariat.jpg" alt="Espace secrétariat : l'agenda"><br><b>Secrétariat</b><br><sub>agenda, dossiers, paiements, véhicules, moniteurs</sub></td>
</tr>
<tr>
<td align="center"><img src="assets/readme/espace-moniteur.jpg" alt="Espace moniteur sur téléphone : planning, paie et carburant"><br><b>Moniteur</b><br><sub>son planning, ses élèves, sa paie, ses pleins</sub></td>
<td align="center"><img src="assets/readme/espace-etudiant.jpg" alt="Espace étudiant : progression, examens, prochain cours et paiements"><br><b>Étudiant</b><br><sub>ses examens, ses séances, son solde</sub></td>
</tr>
</table>

Chaque page vérifie le rôle **sur le serveur**. Un moniteur ne voit ni les finances des élèves, ni la paie des autres.

---

## 07 · Un processus. Un fichier.

```mermaid
flowchart LR
  N["Navigateur<br/>4 espaces"] --> P["Pages Next.js<br/>rôle vérifié"]
  N --> A["Actions serveur<br/>rôle et règles vérifiés"]
  P --> Q["Lectures"]
  A --> T["Contrôle + écriture<br/>une seule transaction"]
  Q --> D[("SQLite<br/>data/anis.db")]
  T --> D
```

Pas de serveur de base de données à installer : tout tient dans un fichier SQLite. Les mots de passe y sont hachés avec scrypt.

---

## Démarrage rapide

Il faut **Node.js 22.13 ou plus récent** (testé avec Node 24 sur Windows 11).

```bash
git clone https://github.com/ymhamdi/AutoEcoleAnis.git
cd AutoEcoleAnis
npm install
npm run dev
```

Ouvrir <http://localhost:3000>. La base de démonstration se crée toute seule. Mot de passe de tous les comptes : **`demo1234`**.

| Espace | E-mail |
|---|---|
| Gérant | `gerant@anis.local` |
| Secrétariat | `secretariat@anis.local` |
| Moniteur | `karim.belhadj@anis.local`, `jean.perrin@anis.local` |
| Étudiant | `thomas.martin@anis.local` |

### Essayez en 5 minutes

À faire le jour où la base est créée.

1. **Se faire refuser.** Au secrétariat, « Nouveau rendez-vous » : Thomas Martin, leçon de conduite, Karim Belhadj, Peugeot 208, demain à 10:00. Lire le message.
2. **Corriger.** Mettre 12:00 et enregistrer.
3. **Encaisser.** Dans « Paiements », enregistrer 300 DT pour Mehdi Gharbi. Le reçu s'ouvre.
4. **Changer de rôle.** Se connecter en Thomas : la leçon de 12:00 est dans ses rendez-vous.
5. **Voir l'ensemble.** Se connecter en gérant : l'encaissé du mois a augmenté.

<details>
<summary><b>Autres commandes</b></summary>

| Commande | Rôle |
|---|---|
| `npm test` | compile l'app et lance les 504 vérifications dans Edge (Windows) ou Chrome |
| `npm run typecheck` | vérifie les types |
| `npm run build` puis `npm start` | version de production |
| `npm run db:reset` | efface la base locale et repart de la démo (arrêter le serveur avant) |

</details>

---

## Étiqueté honnêtement

| Ce qu'on voit | Ce que c'est |
|---|---|
| Élèves, moniteurs, véhicules, montants | données de démonstration inventées |
| Papiers, paiement et paie réglée des captures | saisis dans l'app pour ces images |
| Refus, reçus, calculs de paie | le vrai fonctionnement de l'app |
| Scores, heures et documents des captures | remplis par la démo ; l'auto-école les saisit dans le dossier |

## Limites assumées

- **Un seul ordinateur.** En ligne, l'app tourne sur un ordinateur de l'école, joint par un tunnel HTTPS ([docs/hebergement.md](docs/hebergement.md)). S'il est éteint, l'app l'est aussi.
- **L'ordre des phases n'est pas imposé** : on peut réserver une leçon de conduite avant d'avoir réussi le code.
- **Les résultats d'examen sont saisis à la main** : l'app n'est reliée à aucun service officiel.
- **Pas encore faits :** Messagerie, Paramètres, Bibliothèque, et le bouton « Pratiquer » de l'étudiant.
- **Internet** est nécessaire pour l'installation et la compilation (police Google Fonts), plus ensuite.
- **Tests** lancés sur Windows uniquement.

## Crédits et usage de l'IA

Next.js, React, Tailwind CSS, Lucide, TypeScript, Playwright et la police Plus Jakarta Sans. Le code, les tests et cette page ont été écrits avec l'aide de Claude Code. Les images sont de vraies captures de l'application. Les animations et les deux schémas sont dessinés en code, à partir de ces captures et des règles de l'app.

## Équipe

**Youssef El Mhamdi** · conception et développement

## Documentation

- [docs/hebergement.md](docs/hebergement.md) : la mettre en ligne pour l'école, avec une base vide et des sauvegardes chaque jour
- [docs/overview.md](docs/overview.md) : toutes les règles, la base de données et la structure du code (en anglais)
- [docs/readme-facts.md](docs/readme-facts.md) : la source de chaque nombre (en anglais)
- [tests/](tests/) : les 11 suites de tests

## Organisation

```text
app/         pages : connexion et un dossier par écran
components/  composants d'interface
lib/         règles métier, dates, rôles
lib/server/  base SQLite, sessions, lectures et actions
tests/       tests dans un vrai navigateur
docs/        documentation
```

Licence [MIT](LICENSE).
