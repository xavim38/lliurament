# Lliuraments

Lliuraments és una aplicació web per a un sol docent que permet fer el seguiment dels lliuraments de les pràctiques d'un grup d'alumnes. Mostra una graella amb una fila per alumne i una columna per pràctica, on cada cel·la indica l'estat del lliurament: **Lliurat** (dins de termini), **Tard** o **Pendent**.

## Què s'hi pot fer

- Veure la graella completa d'alumnes × pràctiques, amb els totals per alumne (lliurats, tard i pendents) i, a cada columna, el percentatge de lliuraments fets i els dies que falten (o els que han passat) fins a la data límit.
- Afegir, editar i esborrar alumnes (nom i grup). En esborrar un alumne també se n'esborren els lliuraments.
- Afegir, editar i esborrar pràctiques (títol i data límit). Si es canvia la data límit d'una pràctica, els estats de la columna es recalculen sols, perquè l'estat es deriva de les dates, no es desa.
- Marcar un lliurament fent clic en una cel·la buida i triant-hi la data: la cel·la queda blocada amb la data i un botó **Esborra** que, amb confirmació, desfà el marcat i allibera la cel·la per tornar-la a marcar.
- Rebre un missatge visible quan un canvi es desa o es rebutja, i un disseny adaptat: en mòbil (pantalls de menys de 700 px) la graella es converteix en una targeta per alumne, amb els estats de cada pràctica a dins.

## Requisits

- **Node.js 18 o superior** (s'ha provat amb Node 24). No cal instal·lar cap dependència: el servidor i les proves només fan servir mòduls integrats de Node (`node:http`, `node:fs`, `node:path`, `node:test`…).

## Arrencar l'aplicació

```sh
npm start        # executa `node server.js`
```

Obriu després `http://localhost:3000` al navegador. El servidor escolta al port definit per la variable d'entorn `PORT`, o al 3000 per defecte.

## Proves

```sh
npm test         # executa `node --test`, que descobreix els fitxers *.test.mjs de tests/
```

Les proves d'API arrenquen el servidor real al port 0 amb una còpia temporal de les dades, de manera que mai no toquen `data/lliuraments.json`.

## Estructura de carpetes

```
server.js                 # servidor Node: fitxers estàtics + API JSON /api
webs/
  index.html              # la pàgina única
  styles.css              # tots els estils
  main.js                 # codi de DOM (fetch, esdeveniments, re-renderitzat)
  lliuraments.js          # lògica d'aplicació pura (mòdul ESM compartit per la pàgina, el servidor i les proves)
tests/
  lliuraments.test.mjs    # proves de la lògica
  api.test.mjs            # proves de l'API
data/
  lliuraments.json        # les dades (vegeu més avall)
tasks/                    # fitxers de tasca (acceptance criteria) del flux de desenvolupament
.agents/                  # definicions d'agents, comandaments i skills (el symlink .opencode hi apunta)
AGENTS.md                 # regles del flux de desenvolupament amb agents
PLAN.md                   # pla de construcció i llista de tasques
opencode.json             # configuració de l'entorn d'agents (agent per defecte i permisos)
package.json              # scripts start i test; tipus de mòdul ESM; sense dependències
```

## On es desen les dades

Tot es desa a `data/lliuraments.json`, un únic fitxer JSON que la pàgina només llegeix i escriu a través de l'API. Conté tres col·leccions: `practices` (amb `id`, `title` i `dueDate`), `students` (amb `id`, `name` i `group`) i `deliveries` (una fila per lliurament, amb `studentId`, `practiceId` i `date`). Els `id` són enters positius que mai no es reutilitzen. Exemple:

```json
{
  "practices": [{ "id": 1, "title": "Aritmètica d'enters a x86-64", "dueDate": "2026-10-15" }],
  "students":  [{ "id": 1, "name": "Aina Ferrer Roig", "group": "2DAM-A" }],
  "deliveries": [{ "studentId": 1, "practiceId": 1, "date": "2026-10-12" }]
}
```

Les dates són cadenes `YYYY-MM-DD` que es comparen com a simples dates de calendari: `date <= dueDate` és **Lliurat**, `date > dueDate` és **Tard** i l'absència de fila és **Pendent**.

## Rutes de l'API

Totes sota `/api`, amb JSON com a entrada i sortida. Les respostes correctes tornen sempre la **captura completa** de les dades (`{ practices, students, deliveries }`), perquè el client es redibuixi des d'una única font de veritat. Els errors responen amb `{ "error": "…" }` (un missatge en text pla) i els codis 400 (validació o cos no vàlid), 404 (element o ruta desconeguda), 405 (mètode no permès), 409 (lliurament ja marcat) i 500.

| Mètode i ruta | Cos | Comportament |
|---|---|---|
| `GET /api/data` | – | retorna la captura completa |
| `POST /api/students` | `{ name, group }` | crea un alumne (201) |
| `PATCH /api/students/{id}` | `{ name, group }` | canvia el nom o el grup |
| `DELETE /api/students/{id}` | – | esborra l'alumne **i els seus lliuraments** |
| `POST /api/practices` | `{ title, dueDate }` | crea una pràctica (201) |
| `PATCH /api/practices/{id}` | `{ title, dueDate }` | rederiva els estats de la columna |
| `DELETE /api/practices/{id}` | – | esborra la pràctica **i els seus lliuraments** |
| `POST /api/deliveries` | `{ studentId, practiceId, date }` | marca un lliurament (201); **409** si la cel·la ja està marcada |
| `DELETE /api/deliveries/{studentId}/{practiceId}` | – | desfà el marcat (200); **404** si no n'hi ha cap |

## Avís important: eina d'un sol usuari, sense login

Lliuraments no té autenticació ni gestió d'usuaris: qualsevol persona que arribi a la pàgina pot llegir i modificar totes les dades, i el fitxer `data/lliuraments.json` es desa com a text pla. Està pensat per executar-se **a l'ordinador del propi docent**, en local. **No el publiqueu a Internet amb dades reals d'alumnes**: qualsevol amb accés a la URL podria esborrar o manipular totes les dades i llegir les dades personals de tot el grup.

## Desenvolupament amb agents

Aquest projecte es desenvolupa amb agents d'IA (orquestrador, programador i revisor) seguint un flux de tasques. Les regles d'aquest flux i l'estructura de l'entorn d'agents es documenten a [`AGENTS.md`](AGENTS.md); les definicions viuen a `.agents/` i el pla de construcció amb la llista de tasques, a `PLAN.md`.
