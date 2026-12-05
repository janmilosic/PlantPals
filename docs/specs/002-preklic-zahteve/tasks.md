# 002 – Preklic zahteve ali varstva: naloge

**Specifikacija:** [`spec.md`](./spec.md) · **Načrt:** [`plan.md`](./plan.md) · **Veja:** `feat/002-preklic-zahteve`

Naloge izvajaj po vrsti in jih sproti označi kot opravljene (`- [x]`). Oznake testov (B1–B6,
F1–F2) se ujemajo s tabelo v razdelku 5 načrta. Pravil v `assignment-transitions.ts` ne
spreminjaj in ne podvajaj. Po vsakem urejanju `.ts`/`.tsx` hook zažene ESLint; napake popravi takoj.

## Backend

- [ ] **T1 – Testi pravil preklica (B1–B2)**
  - Opis: v obstoječi `describe('Prehodi statusov varstva')` dodaj dva testa: `findTransition`
    iz `zahtevano` in `sprejeto` v `preklicano` vrne akterja `owner`; iz `v_teku`, `vrnjeno`,
    `potrjeno` in `preklicano` vrne `undefined`.
  - Datoteke: `backend/src/assignments/assignment-transitions.spec.ts`
  - Kriteriji: 1, 2, 6
  - Končano, ko: `npx jest src/assignments/assignment-transitions.spec.ts` uspe (5 testov).

- [ ] **T2 – Service: metoda `cancel`**
  - Opis: `cancel(id, ownerId)` kot en klic `this.transition(id, ownerId, AssignmentStatus.Cancelled)`,
    ob `startCare`/`returnCare`/`confirmReturn`. Brez dodatne logike.
  - Datoteke: `backend/src/assignments/assignments.service.ts`
  - Kriteriji: 1, 2, 6, 7
  - Končano, ko: `npm run build` v `backend/` uspe.

- [ ] **T3 – Testi servisa (B3–B6)**
  - Opis: nov `describe('Preklic varstva – service')` z lastno pomožno `setupCancel()` (lažen
    dokument z vsemi polji za `toPublic`; `findOneAndUpdate` → `{ populate: () => ({ exec }) }`;
    `findById` → `{ exec }`). Pokrij: uspešen preklic `sprejeto` (pogoj `{ _id, status }` in
    `$set: { status: 'preklicano' }`), preklic `v_teku` → `ConflictException` brez klica
    `findOneAndUpdate`, dodeljeni varuh → `ForbiddenException` in tujec → `NotFoundException`,
    `apply` na preklicano zahtevo → `ConflictException`. Obstoječih testov dnevnika ne spreminjaj.
  - Datoteke: `backend/src/assignments/assignments.service.spec.ts`
  - Kriteriji: 1, 2, 5, 6, 7
  - Končano, ko: `npx jest src/assignments/assignments.service.spec.ts` uspe (8 obstoječih + 4 nove).

- [ ] **T4 – Controller: končna točka**
  - Opis: `@Post(':id/cancel')` z `@Roles(UserRole.Owner)` in `@HttpCode(HttpStatus.OK)` pod
    `confirm`, **nad** `@Get(':id')`; samo pokliče `assignmentsService.cancel(id, user.userId)`.
  - Datoteke: `backend/src/assignments/assignments.controller.ts`
  - Kriteriji: 7
  - Končano, ko: v `backend/` uspe `npm run lint && npm test && npm run build`.

## Frontend

- [ ] **T5 – API funkcija**
  - Opis: `cancelAssignment(id): Promise<Assignment>` → `POST /assignments/${id}/cancel`.
  - Datoteke: `frontend/src/api/assignments.ts`
  - Kriteriji: 2, 4
  - Končano, ko: `npm run build` v `frontend/` uspe.

- [ ] **T6 – Gumb za preklic na `/requests/:id`**
  - Opis: `CANCELLABLE_STATUSES = ['zahtevano', 'sprejeto']`; razdelek z gumbom »Prekliči
    varstvo« (ikona `XCircle`, `btn-secondary btn-danger`) samo v teh statusih. `handleCancel()`
    po vzoru `handleConfirm()`: `window.confirm(...)` → ob zavrnitvi nič; sicer
    `setAssignment(await cancelAssignment(id))` in sporočilo »Varstvo je preklicano.«; ob napaki
    `getErrorMessages(err)[0]` in `load()`. Gumb onemogočen med klicem (»Preklicujem ...«).
  - Datoteke: `frontend/src/pages/AssignmentDetailPage.tsx`
  - Kriteriji: 3, 4, 6
  - Končano, ko: ESLint brez napak, `npm run build` v `frontend/` uspe.

- [ ] **T7 – Testi strani (F1–F2)**
  - Opis: v `vi.mock('../api/assignments')` dodaj `cancelAssignment: vi.fn()`. F1: status
    `zahtevano`, `vi.spyOn(window, 'confirm')` najprej `false` (API ni poklican), nato `true` →
    `cancelAssignment('a1')` poklican, prikazana značka »Preklicano«, gumba »Prekliči varstvo« ni.
    F2: za `v_teku`, `vrnjeno`, `potrjeno`, `preklicano` gumba ni. Obstoječi test ostane.
  - Datoteke: `frontend/src/pages/AssignmentDetailPage.test.tsx`
  - Kriteriji: 3, 4, 6
  - Končano, ko: `npx vitest run src/pages/AssignmentDetailPage.test.tsx` uspe (1 obstoječi + 2 nova).

## Preverjanje

- [ ] **T8 – Končno preverjanje**
  - Opis:
    1. V `backend/` in `frontend/`: `npm run lint && npm test && npm run build` – vse mora uspeti
       (8 novih testov, obstoječi ostanejo zeleni).
    2. Playwright MCP po razdelku 6 v `plan.md`: `docker compose up -d mongo`,
       `docker compose stop api`, zagon `npm run start:dev` in `npm run dev`, preverjanje
       `/api/health` in 401 za `/cancel` brez žetona, nato koraki 1–9 (zavrnjen dialog ne
       prekliče, potrjen preklic takoj prikaže »Preklicano«, varuh zahteve ne vidi več in se
       nanjo ne more javiti (409), varuhov preklic → 403, ponoven preklic → 409, konzola brez napak).
    3. Po preizkusu ustavi razvojna strežnika; kontejnerja `api` **ne** zaganjaj znova.
  - Datoteke: brez sprememb (razen popravkov, če preverjanje kaj odkrije).
  - Kriteriji: 1–7
  - Končano, ko: vsi ukazi uspejo v obeh mapah in vsi koraki Playwright preizkusa so uspešni.
