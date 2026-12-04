# 001 – Dnevnik oskrbe: naloge

**Specifikacija:** [`spec.md`](./spec.md) · **Načrt:** [`plan.md`](./plan.md) · **Veja:** `feat/001-dnevnik-oskrbe`

Naloge izvajaj po vrsti in jih sproti označi kot opravljene (`- [x]`). Oznake testov (B1–B14,
F1–F4) se ujemajo s tabelo v razdelku 5 načrta. Po vsakem urejanju `.ts`/`.tsx` hook zažene
ESLint; napake popravi takoj.

## Backend

- [x] **T1 – Čista pravila dnevnika**
  - Opis: dodaj `CARE_LOG_OPEN_STATUSES`, `canAddCareLogEntry(status)`,
    `isFutureDay(date, now)` (koledarski dan v `Europe/Ljubljana`) in `sortCareLog(entries)`
    (stabilno naraščajoče po `date`).
  - Datoteke: `backend/src/assignments/care-log.rules.ts` (nova)
  - Kriteriji: 1, 2, 6, 10
  - Končano, ko: `npx tsc --noEmit` v `backend/` uspe in ESLint ne javi napak.

- [x] **T2 – Testi pravil (B1–B3)**
  - Opis: testi za dovoljen status, datum v prihodnosti (tudi tik po polnoči po slovenskem
    času) in kronološko urejanje.
  - Datoteke: `backend/src/assignments/care-log.rules.spec.ts` (nova)
  - Kriteriji: 1, 2, 6, 10
  - Končano, ko: `npx jest src/assignments/care-log.rules.spec.ts` uspe (3 testi).

- [x] **T3 – DTO za vnos**
  - Opis: `CreateCareLogEntryDto` z `date` (obvezen, ISO), `task` (obvezno, trim, ≤ 100) in
    `notes` (neobvezno, trim, ≤ 1000); vsa sporočila v slovenščini.
  - Datoteke: `backend/src/assignments/dto/care-log.dto.ts` (nova)
  - Kriteriji: 2, 5
  - Končano, ko: datoteka se prevede, ESLint brez napak.

- [x] **T4 – Testi DTO (B4–B6)**
  - Opis: veljaven vnos (opombe neobvezne); manjkajoč ali neveljaven datum in prazno opravilo;
    predolgo opravilo in opombe. Preveri `error.property` in slovenska sporočila.
  - Datoteke: `backend/src/assignments/dto/care-log.dto.spec.ts` (nova)
  - Kriteriji: 2, 5
  - Končano, ko: `npx jest src/assignments/dto/care-log.dto.spec.ts` uspe (3 testi).

- [x] **T5 – Service: branje dnevnika**
  - Opis: tip `PublicCareLogEntry`, pomožna `toPublicCareLog()` (uporabi `sortCareLog`) in
    `getCareLog(id, userId)` prek `findParticipantOrThrow` (tujec ali neveljaven ID → 404).
  - Datoteke: `backend/src/assignments/assignments.service.ts`
  - Kriteriji: 6, 7, 11
  - Končano, ko: `npm run build` v `backend/` uspe.

- [x] **T6 – Service: dodajanje vnosa**
  - Opis: `addCareLogEntry(id, userId, dto)`: udeleženec (404), dodeljeni varuh (403), status
    `v_teku` prek `canAddCareLogEntry` (409), datum ne v prihodnosti (400), atomaren
    `findOneAndUpdate` z `$push` in `authorId` iz žetona; `null` → 409; vrne cel dnevnik.
  - Datoteke: `backend/src/assignments/assignments.service.ts`
  - Kriteriji: 1, 2, 3, 4, 5, 9, 10, 11
  - Končano, ko: `npm run build` v `backend/` uspe.

- [x] **T7 – Testi servisa (B7–B14)**
  - Opis: lažen model po vzoru iz skilla `pisanje-testov`; pokrij uspešen vnos z avtorjem,
    lastnika (403), tujca pri branju in pisanju (404), vrnjeno/potrjeno (409), sočasno
    spremembo statusa (409), datum v prihodnosti (400), kronološko branje in prazen dnevnik.
  - Datoteke: `backend/src/assignments/assignments.service.spec.ts` (nova)
  - Kriteriji: 1, 2, 3, 4, 5, 6, 7, 9, 10, 11
  - Končano, ko: `npx jest src/assignments/assignments.service.spec.ts` uspe (8 testov).

- [x] **T8 – Controller: končni točki**
  - Opis: `@Get(':id/care-log')` z `@Roles(Owner, Sitter)` in `@Post(':id/care-log')` z
    `@Roles(Sitter)` in `@HttpCode(HttpStatus.CREATED)`, obe **nad** `@Get(':id')`, brez logike.
  - Datoteke: `backend/src/assignments/assignments.controller.ts`
  - Kriteriji: 1, 9, 11
  - Končano, ko: v `backend/` uspe `npm run lint && npm test && npm run build`.

## Frontend

- [x] **T9 – API funkcije in tipi**
  - Opis: tipa `CareLogEntry` in `CareLogEntryInput`, funkciji `getCareLog(id)` in
    `addCareLogEntry(id, data)`; `todayIso()` premakni sem iz `SitterAssignmentDetailPage.tsx`
    in ga izvozi.
  - Datoteke: `frontend/src/api/assignments.ts`, `frontend/src/pages/SitterAssignmentDetailPage.tsx`
    (samo uvoz `todayIso`)
  - Kriteriji: 4, 6
  - Končano, ko: `npm run build` v `frontend/` uspe.

- [x] **T10 – Komponenta `CareLog`**
  - Opis: razdelek »Dnevnik oskrbe« (ikona iz `lucide-react`), seznam z datumom
    (`formatDate`), opravilom in opombami; prazno stanje »Zaenkrat ni vnosov«; samo za branje.
  - Datoteke: `frontend/src/components/CareLog.tsx` (nova)
  - Kriteriji: 6, 7, 9
  - Končano, ko: ESLint brez napak.

- [x] **T11 – Testi `CareLog` (F1–F2)**
  - Opis: prikaz vnosov v podanem vrstnem redu brez gumbov za urejanje/brisanje; prazno stanje.
  - Datoteke: `frontend/src/components/CareLog.test.tsx` (nova)
  - Kriteriji: 6, 7, 9
  - Končano, ko: `npx vitest run src/components/CareLog.test.tsx` uspe (2 testa).

- [x] **T12 – Komponenta `CareLogForm`**
  - Opis: polja datum (`required`, `max` = danes, privzeto danes), opravilo (`required`,
    `maxLength` 100), opombe (`maxLength` 1000); oddaja prek `addCareLogEntry`, ob uspehu
    `onAdded(entries)` in počiščena polja, ob napaki vsa sporočila iz `getErrorMessages(err)`;
    gumb onemogočen med pošiljanjem.
  - Datoteke: `frontend/src/components/CareLogForm.tsx` (nova)
  - Kriteriji: 2, 4, 5
  - Končano, ko: ESLint brez napak, `npm run build` v `frontend/` uspe.

- [x] **T13 – Varuhova stran `/care/:id`**
  - Opis: ob nalaganju `getCareLog` poleg `getAssignment`; `CareLogForm` samo pri `v_teku`
    z `onAdded={setCareLog}`; `CareLog` pri `v_teku`, `vrnjeno`, `potrjeno`.
  - Datoteke: `frontend/src/pages/SitterAssignmentDetailPage.tsx`
  - Kriteriji: 1, 4, 6, 7, 10
  - Končano, ko: `npm run build` v `frontend/` uspe.

- [x] **T14 – Test varuhove strani (F3)**
  - Opis: `vi.mock('../api/assignments')`, `MemoryRouter` z `:id`; status `v_teku`, oddaja
    obrazca z `fireEvent`, nov vnos se prikaže brez ponovnega klica `getCareLog`.
  - Datoteke: `frontend/src/pages/SitterAssignmentDetailPage.test.tsx` (nova)
  - Kriteriji: 4
  - Končano, ko: `npx vitest run src/pages/SitterAssignmentDetailPage.test.tsx` uspe (1 test).

- [x] **T15 – Lastnikova stran `/requests/:id`**
  - Opis: v `load()` dodaj `getCareLog(id)`; `CareLog` pri `v_teku`, `vrnjeno`, `potrjeno`;
    brez obrazca.
  - Datoteke: `frontend/src/pages/AssignmentDetailPage.tsx`
  - Kriteriji: 6, 7, 8, 9
  - Končano, ko: `npm run build` v `frontend/` uspe.

- [x] **T16 – Test lastnikove strani (F4)**
  - Opis: `vi.mock('../api/assignments')`, `MemoryRouter`; ob odprtju se pokliče `getCareLog`,
    vnosi so prikazani, obrazca (polje »Opravilo« / gumb za dodajanje) ni.
  - Datoteke: `frontend/src/pages/AssignmentDetailPage.test.tsx` (nova)
  - Kriteriji: 6, 8, 9
  - Končano, ko: `npx vitest run src/pages/AssignmentDetailPage.test.tsx` uspe (1 test).

## Preverjanje

- [ ] **T17 – Končno preverjanje**
  - Opis:
    1. V `backend/` in `frontend/`: `npm run lint && npm test && npm run build` – vse mora
       uspeti (skupaj 18 novih testov, obstoječi testi ostanejo zeleni).
    2. Playwright MCP po razdelku 6 v `plan.md`: `docker compose up -d mongo`,
       `docker compose stop api` (MongoDB teče naprej), zagon `npm run start:dev` in
       `npm run dev`, preverjanje `/api/health`, nato koraki 1–10 (varuh doda vnos, napačen
       vnos se zavrne s slovenskim sporočilom, takojšen prikaz, lastnik vidi vnose po
       osvežitvi, lastnikov POST → 403, po vrnitvi ni obrazca, konzola brez napak).
    3. Po preizkusu ustavi razvojna strežnika; kontejnerja `api` **ne** zaganjaj znova.
  - Datoteke: brez sprememb (razen popravkov, če preverjanje kaj odkrije).
  - Kriteriji: 1–11
  - Končano, ko: vsi ukazi uspejo v obeh mapah in vsi koraki Playwright preizkusa so uspešni.
