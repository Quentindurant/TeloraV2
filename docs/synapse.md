# Liaison Telora et Synapse

Synapse est le CRM de GC Développement : c'est lui qui connaît les partenaires et
leurs clients. Telora gère leur téléphonie dans Wazo. Ce document décrit ce qui est
déjà en place et ce qu'il reste à brancher.

## Qui possède quoi

| Donnée | Référence | Dans Telora |
|---|---|---|
| Partenaire : nom, couleur | Synapse | `Partner` (copie) |
| Client : nom, ville, numéro principal, partenaire | Synapse | `Client` (copie) |
| Note interne GC | Telora | `Client.internalNote` |
| Tenant Wazo, contexte, postes, utilisateurs, plan d'appel | Wazo, via Telora | jamais dans Synapse |

La clé commune est l'identifiant Synapse : `Partner.synapseId` et `Client.synapseId`,
uniques, facultatifs. Un client créé à la main dans Telora peut recevoir son
identifiant plus tard (bouton « Modifier » de la fiche client).

## Déjà en place

- **Un seul point d'entrée** : `backend/src/clients/directory.service.ts`. L'interface
  l'utilise aujourd'hui, et la synchronisation Synapse devra l'utiliser telle quelle.
  Ses règles s'appliquent donc partout : réservé aux équipes GC, traces dans
  l'historique, numéro vérifié, et aucun tenant Wazo orphelin en cas d'échec.
- **Création rejouable** : `createPartner` et `createClient` avec un `synapseId` déjà
  connu renvoient la fiche existante (`existing: true`) au lieu d'en créer une
  deuxième. Synapse peut donc renvoyer le même message sans risque de doublon.
- **Lien vers Synapse** : sur la fiche client, le bouton « Synapse » ouvre
  `SYNAPSE_CLIENT_URL` (variable du `.env` du serveur), où `{id}` est remplacé par
  l'identifiant Synapse. Exemple : `https://synapse.exemple.fr/clients/{id}`.
  Sans identifiant ou sans cette variable, le bouton reste grisé.

## Ce qu'il reste à faire pour la synchronisation

1. **Choisir le sens.** Il est recommandé que Synapse pousse vers Telora à chaque
   création ou modification. Telora n'a alors aucun accès à donner à la base de
   Synapse.
2. **Authentifier Synapse.** Il faut une clé de service propre à Synapse, distincte
   des comptes humains : un garde dédié qui compare l'empreinte de la clé, avec
   une liste d'adresses IP autorisées et une limite de débit. L'acteur à passer au
   service est `{ id: null, name: 'Synapse', kind: 'GC' }`, et l'historique
   affichera « Synapse ».
3. **Exposer deux routes**, qui appellent simplement le service existant :
   - `PUT /api/sync/partners/:synapseId` → `createPartner` puis, si la fiche existe
     déjà, `updatePartner` ;
   - `PUT /api/sync/clients/:synapseId` → même chose avec `createClient` et
     `updateClient`. Le partenaire est désigné par son `synapseId`, que la route
     traduit en `partnerId`.
4. **Suppression.** Elle n'est pas prévue : un client supprimé dans Synapse ne doit
   jamais effacer sa téléphonie sans décision humaine. À trancher avec Geoffroy.

## Format attendu (proposition)

```json
PUT /api/sync/clients/CLI-4242
{ "name": "Pharmacie du Centre", "city": "Cholet", "partnerSynapseId": "PART-12", "mainNumber": "02 41 00 00 00" }
```

Réponse : `{ "id": "<uuid Telora>", "existing": true|false }`.
