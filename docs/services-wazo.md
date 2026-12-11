# Écrans « services » et correspondance avec Wazo

Ce document décrit ce que les écrans Groupes, Files, SVI, Boîtes vocales, Sons,
Utilisateurs, Numéros, Plan d'appel et Horaires envoient à Wazo (wazo-confd 1.1).

## Principe : brouillon, puis publication

- Toute modification (inspecteur, glisser-déposer, création, suppression) va dans
  le brouillon du client (table `ConfigDraft`). Rien n'est envoyé à Wazo.
- « Publier » relit la configuration actuelle de Wazo, calcule les différences avec
  le brouillon et les applique dans cet ordre : créations, réglages et liens,
  suppressions. À la première erreur, la publication s'arrête : ce qui a été fait
  reste fait (et tracé), le brouillon garde le reste.
- Chaque publication enregistre une version complète (`ConfigVersion`). « Restaurer »
  la remet dans le brouillon.
- Exceptions, appliquées tout de suite : la fermeture immédiate (urgence) et
  l'envoi ou la suppression d'un fichier son.

## Correspondance

| Telora | Wazo |
| --- | --- |
| Groupe : nom, numéro, stratégie, sonnerie, musique | `groups` (label, ring_strategy, timeout, music_on_hold) et `extensions` |
| Membres d'un groupe, dans l'ordre | `PUT /groups/{uuid}/members/users` (priority) |
| Si personne ne répond | `PUT /groups/{uuid}/fallbacks` (noanswer_destination) |
| Boîte du groupe | Donnée Telora (`Client.meta.grpVm`) : Wazo n'a pas de boîte attachée à un groupe |
| File : distribution, attente maximale, annonce de position | `queues` (options strategy, announce-position ; timeout) |
| Agents d'une file | `PUT/DELETE /queues/{id}/members/users/{uuid}` |
| SVI : annonce, touches, rien tapé, erreurs | `ivr` (greeting_sound, choices, timeout_destination, invalid_destination) |
| Boîte vocale partagée | `voicemails` ; les personnes qui la consultent sont une donnée Telora |
| Messagerie personnelle | `POST /users/{uuid}/voicemails` et sa dissociation |
| Options des messageries | ask_password, email, attach_audio, delete_messages, max_messages, language |
| Musiques d'attente | `moh` (+ envoi du fichier) |
| Annonces | `sounds`, catégorie `telora` (+ envoi du fichier) |
| Utilisateur : nom, poste, renvoi | `users`, extension de sa ligne, `PUT /users/{uuid}/fallbacks` |
| Nouvel utilisateur | `POST /users` avec une ligne SIP et son numéro interne |
| Numéro entrant | `incalls` + extension dans le contexte entrant du tenant |
| Plan d'appel « Ouvert » | destination des numéros qui suivent le plan |
| Plan d'appel « Fermé » | `closed_destination` des horaires suivis par le plan |
| Horaires | `schedules` : open_periods (une période par plage et par groupe de jours) |
| Jours fériés | exceptional_periods (journée entière, vers « Fermé ») |
| Fermeture exceptionnelle | exceptional_periods ; « matin seulement » ferme à partir de 12 h. Le motif est gardé par Telora |
| Fermer maintenant | exceptional_periods du jour (de maintenant à l'heure de fin) + annonce d'accueil des numéros ; le serveur rouvre seul à l'heure prévue |

Destinations : groupe, file, SVI, utilisateur, boîte vocale, annonce (son),
numéro externe (via la première sortie du tenant, sinon une extension), annuaire,
raccrocher. Une destination Wazo que Telora ne sait pas représenter est gardée
telle quelle (« Réglage Wazo ») et n'est jamais modifiée sans action explicite.

## Limites connues de ce lot

- Pas encore testé contre un vrai Wazo : les appels suivent le code source de
  wazo-confd, mais un essai sur le Wazo de démonstration est indispensable avant
  tout client réel.
- Un SVI n'a pas de numéro interne dans Wazo : il se joint par un numéro entrant ou
  une destination.
- Les écrans marqués « bientôt » (Standard, Interception, Présence, Lignes SIP,
  Touches, Services, Activité, Sécurité, Raccordement) n'affichent rien tant qu'ils
  ne lisent pas les vraies données de Wazo.
- Le moteur côté interface (`frontend/components/services/engine.ts`) vient de la
  maquette et n'est pas encore typé.
- Un brouillon par client, partagé : le dernier qui enregistre l'emporte.
