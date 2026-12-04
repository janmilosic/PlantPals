# 001 – Dnevnik oskrbe: tehnični načrt

**Specifikacija:** [`spec.md`](./spec.md) · **Zgodbi:** US-10, US-11 · **Veja:** `feat/001-dnevnik-oskrbe`

## 1. Povzetek pristopa

- Shema `CareLogEntry` in polje `CareAssignment.careLog` že obstajata, zato **sheme ne spreminjamo**
  (brez migracije, brez novih polj).
- Funkcionalnost dodamo kot razširitev obstoječega modula `assignments` (dve novi končni točki:
  `GET` in `POST /api/assignments/:id/care-log`), brez novega modula in brez novih knjižnic.
- Pravila (v katerem statusu je vnos dovoljen, datum ne v prihodnosti, kronološko urejanje)
  izločimo v **čiste funkcije** v novi datoteki `care-log.rules.ts`, da jih testiramo brez baze.
- Dostop preverjamo v servisu z obstoječim `findParticipantOrThrow` (tuj uporabnik → 404,
  udeleženec brez pravice → 403, napačen status → 409). Vnos dodamo atomarno z
  `findOneAndUpdate({ _id, sitterId, status: v_teku }, { $push: { careLog } })`.
- Avtor vnosa je vedno `user.userId` iz JWT; `ValidationPipe({ whitelist: true })` iz telesa
  odstrani morebitni `authorId`.
- Na frontendu dodamo dve komponenti: `CareLog` (seznam samo za branje, prazno stanje) in
  `CareLogForm` (obrazec za varuha). Obe strani (`/requests/:id`, `/care/:id`) naložita dnevnik
  ob odprtju; varuhova stran po uspešnem vnosu takoj posodobi seznam iz odgovora API-ja.

## 2. Končne točke API-ja

Obe poti sta zaščiteni z JWT (privzeto). Pot v controllerju brez predpone `/api`.

### `GET /api/assignments/:id/care-log`

| | |
|---|---|
| Vloga | `@Roles(UserRole.Owner, UserRole.Sitter)` |
| Dostop | lastnik varstva ali dodeljeni varuh (preverjeno v servisu) |
| Vhod | `:id` (ObjectId varstva) |
| Odgovor `200` | `CareLogEntry[]`, urejeno kronološko naraščajoče po `date`, ob enakem datumu po vrstnem redu dodajanja |
| `403` | uporabnik nima vloge lastnik ali varuh (npr. samo admin) – `RolesGuard` |
| `404` | neveljaven ID, varstvo ne obstaja ali uporabnik ni udeleženec (»Zahteva ne obstaja«) |

### `POST /api/assignments/:id/care-log`

| | |
|---|---|
| Vloga | `@Roles(UserRole.Sitter)`, `@HttpCode(HttpStatus.CREATED)` |
| Dostop | samo **dodeljeni varuh**, samo v statusu `v_teku` |
| Vhod (telo) | `{ date: string (ISO datum, obvezen), task: string (obvezno, ≤ 100), notes?: string (≤ 1000) }` |
| Odgovor `201` | celoten posodobljen dnevnik `CareLogEntry[]` (urejen enako kot pri GET) |
| `400` | neveljaven vhod (DTO) ali datum v prihodnosti – sporočila v slovenščini |
| `403` | uporabnik nima vloge varuh (`RolesGuard`) **ali** je udeleženec, ki ni dodeljeni varuh (lastnik z obema vlogama) – »Vnose v dnevnik lahko dodaja samo dodeljeni varuh« |
| `404` | neveljaven ID, varstvo ne obstaja ali uporabnik ni udeleženec |
| `409` | varstvo ni v statusu `v_teku` (npr. »Vnosi v dnevnik so mogoči samo, ko je varstvo v teku«) ali se je status medtem spremenil |

Javni tip vnosa:

```ts
export interface PublicCareLogEntry {
  id: string;        // _id poddokumenta
  date: Date;
  task: string;
  notes: string;
  authorId: string;
}
```

**Zakaj POST vrne celoten dnevnik:** urejanje ostane na enem mestu (strežnik), frontend samo
zamenja stanje in vnos se takoj prikaže na pravem mestu (kriterij 4). Dnevnik je majhen
(vgnezden v enem dokumentu), zato je odgovor poceni.

## 3. Spremembe v backendu

### `backend/src/assignments/care-log.rules.ts` (nova)
Čiste funkcije brez odvisnosti od Mongoose:
- `CARE_LOG_OPEN_STATUSES = [AssignmentStatus.InProgress]` in
  `canAddCareLogEntry(status: AssignmentStatus): boolean`.
- `isFutureDay(date: Date, now: Date): boolean` – primerja **koledarski dan** v časovnem pasu
  `Europe/Ljubljana` (prek `Intl`/`toLocaleDateString('sv-SE', { timeZone })` → `YYYY-MM-DD`),
  da vnos za »danes« ne pade zaradi UTC zamika okoli polnoči.
- `sortCareLog<T extends { date: Date }>(entries: T[]): T[]` – stabilno naraščajoče po `date`
  (nespremenjen vrstni red ob enakem datumu = vrstni red dodajanja).

Pravila prehodov statusov (`assignment-transitions.ts`) ostanejo nespremenjena – dnevnik statusa
ne spreminja.

### `backend/src/assignments/dto/care-log.dto.ts` (nova)
`CreateCareLogEntryDto` po vzoru `plant.dto.ts` (trim prek `@Transform`):
- `date!: string` – `@IsDateString({ strict: true }, { message: 'Vnesite veljaven datum' })`,
  `@IsDefined({ message: 'Datum je obvezen' })`.
- `task!: string` – `@Transform(trim)`, `@MaxLength(100, { message: 'Opravilo je predolgo (največ 100 znakov)' })`,
  `@IsNotEmpty({ message: 'Opravilo je obvezno' })`, `@IsString({ message: 'Opravilo je obvezno' })`.
- `notes?: string` – `@IsOptional()`, `@Transform(trim)`,
  `@MaxLength(1000, { message: 'Opombe so predolge (največ 1000 znakov)' })`, `@IsString()`.

### `backend/src/assignments/assignments.service.ts`
- Nov izvožen tip `PublicCareLogEntry` in zasebna pomožna `toPublicCareLog(entries)` →
  `sortCareLog(...)` + preslikava `_id → id`, `authorId → string`.
- `getCareLog(id, userId): Promise<PublicCareLogEntry[]>`
  1. `findParticipantOrThrow(id, userId)` (404 za tuje/neobstoječe),
  2. vrne `toPublicCareLog(assignment.careLog)`.
- `addCareLogEntry(id, userId, dto): Promise<PublicCareLogEntry[]>`
  1. `findParticipantOrThrow(id, userId)` → 404,
  2. če `sitterId` ≠ `userId` → `ForbiddenException` (pokrije lastnika, ki ima tudi vlogo varuh),
  3. če `!canAddCareLogEntry(status)` → `ConflictException` s slovenskim sporočilom,
  4. `date = new Date(dto.date)`; če `isFutureDay(date, new Date())` →
     `BadRequestException('Datum vnosa ne sme biti v prihodnosti')`,
  5. atomarno: `findOneAndUpdate({ _id, sitterId: userObjectId, status: InProgress },
     { $push: { careLog: { date, authorId: userObjectId, task, notes: notes ?? '' } } }, { new: true })`,
  6. `null` → `ConflictException('Status varstva se je medtem spremenil')`,
  7. vrne `toPublicCareLog(updated.careLog)`.

### `backend/src/assignments/assignments.controller.ts`
Dve novi metodi (samo usmerjanje), postavljeni **nad** `@Get(':id')`:

```ts
@Get(':id/care-log')
@Roles(UserRole.Owner, UserRole.Sitter)
getCareLog(@CurrentUser() user: AuthUser, @Param('id') id: string) {
  return this.assignmentsService.getCareLog(id, user.userId);
}

@Post(':id/care-log')
@Roles(UserRole.Sitter)
@HttpCode(HttpStatus.CREATED)
addCareLogEntry(
  @CurrentUser() user: AuthUser,
  @Param('id') id: string,
  @Body() dto: CreateCareLogEntryDto,
) {
  return this.assignmentsService.addCareLogEntry(id, user.userId, dto);
}
```

Brez sprememb: shema, modul, `main.ts`, `package.json`.

## 4. Spremembe v frontendu

### `frontend/src/api/assignments.ts`
- Tipa `CareLogEntry { id; date: string; task; notes; authorId }` in
  `CareLogEntryInput { date: string; task: string; notes?: string }`.
- `getCareLog(id): Promise<CareLogEntry[]>` → `GET /assignments/${id}/care-log`.
- `addCareLogEntry(id, data): Promise<CareLogEntry[]>` → `POST /assignments/${id}/care-log`.
- `todayIso()` premaknemo iz `SitterAssignmentDetailPage.tsx` sem (izvoz), da ga uporabita stran
  in obrazec (privzeta vrednost in `max` datumskega polja).

### `frontend/src/components/CareLog.tsx` (nova)
- Props: `entries: CareLogEntry[]`.
- Razdelek `<section className="card section">` z naslovom »Dnevnik oskrbe«.
- Prazen seznam → `<p className="muted">Zaenkrat ni vnosov</p>`.
- Sicer seznam (`<ol>`, vrstni red kot ga vrne API) z datumom (`formatDate`), opravilom in
  opombami (če niso prazne). Samo za branje – brez gumbov za urejanje/brisanje. Ikona iz
  `lucide-react` (npr. `NotebookPen`) ob naslovu.

### `frontend/src/components/CareLogForm.tsx` (nova)
- Props: `assignmentId: string`, `onAdded: (entries: CareLogEntry[]) => void`.
- Polja: datum (`type="date"`, `required`, `max={todayIso()}`, privzeto danes), opravilo
  (`required`, `maxLength={100}`), opombe (`textarea`, `maxLength={1000}`).
- Ob oddaji kliče `addCareLogEntry`; ob uspehu `onAdded(entries)`, počisti opravilo in opombe
  ter prikaže »Vnos je dodan.«; ob napaki prikaže **vsa** sporočila iz `getErrorMessages(err)`
  v `alert alert-error`. Gumb onemogočen med pošiljanjem (»Shranjujem ...«).

### `frontend/src/pages/SitterAssignmentDetailPage.tsx` (varuh, `/care/:id`)
- Ob nalaganju poleg `getAssignment` pokliče še `getCareLog` (`Promise.all`) in hrani `careLog`.
- `CareLogForm` prikaže samo pri `status === 'v_teku'`; `onAdded={setCareLog}` → takojšen prikaz.
- `CareLog` prikaže pri statusih `v_teku`, `vrnjeno`, `potrjeno`.
- Po `returnCare` (status → `vrnjeno`) obrazec izgine sam od sebe zaradi pogoja na statusu.

### `frontend/src/pages/AssignmentDetailPage.tsx` (lastnik, `/requests/:id`)
- V `load()` doda `getCareLog(id)` v `Promise.all`; ob osvežitvi strani se naložijo novi vnosi.
- `CareLog` (samo za branje) pri statusih `v_teku`, `vrnjeno`, `potrjeno`; **brez** obrazca.

Opomba: dnevnik se kliče samo pri statusih, kjer ga prikazujemo, da se izognemo odvečnemu klicu
pri `zahtevano`/`sprejeto` (implementacijska podrobnost, ni pogoj).

## 5. Testi in pokritost kriterijev

Backend (Jest, uvoz iz `@jest/globals`, brez prave baze), frontend (Vitest + Testing Library,
`fireEvent`, API zamenjan z `vi.mock`, strani ovite v `MemoryRouter`).

| # | Datoteka | Test (`it`) | Kriteriji |
|---|---|---|---|
| B1 | `care-log.rules.spec.ts` | vnos je dovoljen samo, ko je varstvo v teku, pri vseh drugih statusih (tudi vrnjeno in potrjeno) ne | 1, 10 |
| B2 | `care-log.rules.spec.ts` | današnji datum ni v prihodnosti tudi tik po polnoči po slovenskem času, jutrišnji je | 2 |
| B3 | `care-log.rules.spec.ts` | vnosi so urejeni kronološko, enaki datumi ohranijo vrstni red dodajanja | 6 |
| B4 | `dto/care-log.dto.spec.ts` | veljaven vnos z datumom in opravilom prestane validacijo, opombe so neobvezne | 2 |
| B5 | `dto/care-log.dto.spec.ts` | manjkajoč ali neveljaven datum in prazno opravilo (tudi samo presledki) se zavrnejo s slovenskimi sporočili | 2, 5 |
| B6 | `dto/care-log.dto.spec.ts` | opravilo daljše od 100 znakov in opombe daljše od 1000 znakov se zavrnejo | 2, 5 |
| B7 | `assignments.service.spec.ts` | dodeljeni varuh med varstvom doda vnos, avtor je prijavljeni varuh, vrne se posodobljen dnevnik (preveri `$push` v `findOneAndUpdate`) | 1, 3, 4 |
| B8 | `assignments.service.spec.ts` | lastnik varstva ne more dodati vnosa (`ForbiddenException`) | 9, 11 |
| B9 | `assignments.service.spec.ts` | tuj uporabnik dnevnika ne vidi in vanj ne more pisati, neveljaven ID prav tako (`NotFoundException`) | 1, 11 |
| B10 | `assignments.service.spec.ts` | vnosa ni mogoče dodati, ko je varstvo vrnjeno ali potrjeno (`ConflictException`) | 10 |
| B11 | `assignments.service.spec.ts` | če se status medtem spremeni, se vnos zavrne (`findOneAndUpdate` vrne `null` → 409) | 10 |
| B12 | `assignments.service.spec.ts` | vnos z datumom v prihodnosti se zavrne (`BadRequestException`) | 2, 5 |
| B13 | `assignments.service.spec.ts` | lastnik in dodeljeni varuh dobita vse vnose kronološko | 6 |
| B14 | `assignments.service.spec.ts` | prazen dnevnik vrne prazen seznam | 7 |
| F1 | `components/CareLog.test.tsx` | prikaže datum, opravilo in opombe vseh vnosov v podanem vrstnem redu, brez gumbov za urejanje ali brisanje | 6, 9 |
| F2 | `components/CareLog.test.tsx` | prazen dnevnik prikaže »Zaenkrat ni vnosov« | 7 |
| F3 | `pages/SitterAssignmentDetailPage.test.tsx` | varuh med varstvom vidi obrazec in nov vnos se po oddaji takoj prikaže brez ponovnega nalaganja | 4 |
| F4 | `pages/AssignmentDetailPage.test.tsx` | lastnik ob odprtju strani vidi vnose dnevnika in nima obrazca za dodajanje | 6, 8, 9 |

Skupaj **18 testov** (14 backend, 4 frontend). Pokritost kriterijev:

| Kriterij | Testi |
|---|---|
| 1 – samo dodeljeni varuh, samo v teku | B1, B7, B9 |
| 2 – datum, opravilo, opombe in omejitve | B2, B4, B5, B6, B12 |
| 3 – avtor je prijavljeni varuh | B7 |
| 4 – takojšen prikaz | B7, F3 |
| 5 – zavrnitev s slovenskim sporočilom | B5, B6, B12 |
| 6 – vsi vnosi kronološko | B3, B13, F1, F4 |
| 7 – »Zaenkrat ni vnosov« | B14, F2 |
| 8 – lastnik vidi nove vnose ob osvežitvi | F4 (dnevnik se naloži ob vsakem odprtju strani), ročno s Playwright |
| 9 – lastnik ne dodaja, ne ureja, ne briše | B8, F1, F4 |
| 10 – po vrnitvi ali potrditvi ni novih vnosov | B1, B10, B11 |
| 11 – tujec ne vidi (404), napačna vloga 403 | B8, B9 (403 za napačno vlogo zagotavlja obstoječi `RolesGuard`, pokrit v `roles.guard.spec.ts`) |

Komponenta `CareLogForm` nima ločenega testa; njeno glavno obnašanje (oddaja in takojšen
prikaz) pokrije F3, prikaz napake z `getErrorMessages` pa ročni preizkus s Playwright (korak 5).

Service testi uporabljajo lažen model po vzoru iz skilla `pisanje-testov`
(`findOne` → `{ exec }`, `findOneAndUpdate` → `{ exec }`, konstruktor `(model, {}, {})`).

## 6. Preverjanje s Playwright MCP

Priprava (pozor: `docker compose up -d` zažene tudi kontejner `api` s **staro kodo** na portu
3000, ki bi zasedel port in odgovarjal namesto razvojnega strežnika):

1. `docker compose up -d mongo` – zagotovi, da MongoDB teče.
2. `docker compose stop api` – ustavi **samo** kontejner `api`, MongoDB teče naprej.
   Preveri z `docker compose ps`, da je `mongo` v teku in `api` ustavljen.
3. `cd backend && npm run start:dev`, `cd frontend && npm run dev`.
4. `curl http://localhost:3000/api/health` – odgovarja razvojni strežnik z novo kodo
   (dodatno preverjanje: `GET /api/assignments/x/care-log` brez žetona vrne 401, ne 404).

Po preizkusu kontejnerja `api` **ne zaganjamo znova**; ustavimo le razvojna strežnika.

Potek:

1. Registracija/prijava `lastnik.test@plantpals.si` (vloga lastnik) in `varuh.test@plantpals.si`
   (vloga varuh), geslo `Test12345!`. Varuh nastavi mesto in razpoložljivost, ki zajema današnji dan.
2. Lastnik doda rastlino in zahtevo za varstvo z začetkom **danes** v istem mestu.
3. Varuh se javi (`/care` odprte zahteve), lastnik ga izbere na `/requests/:id`.
4. Varuh na `/care/:id` klikne »Začni varstvo« → prikaže se dnevnik z »Zaenkrat ni vnosov« in obrazec.
5. Varuh odda prazen obrazec / opravilo samo s presledki → preveri slovensko sporočilo napake
   (in da se ni nič dodalo). Poskus z jutrišnjim datumom (prek `browser_evaluate` mimo `max`)
   → »Datum vnosa ne sme biti v prihodnosti«.
6. Varuh doda vnos »Zalivanje« z opombo → vnos se takoj pojavi v seznamu (brez osvežitve,
   preveri z `browser_snapshot` in `browser_network_requests`, da ni ponovnega GET strani).
7. Lastnik odpre `/requests/:id` → vidi vnos (datum, opravilo, opombe), nima obrazca. Varuh doda
   drugi vnos, lastnik osveži stran → vidi oba, kronološko.
8. Kot lastnik z `browser_evaluate` pošlje `POST /api/assignments/:id/care-log` z žetonom iz
   `localStorage` → pričakovan **403**.
9. Varuh klikne »Zaključi oskrbo (vrni)« → obrazec izgine, dnevnik ostane viden; lastnik potrdi
   vrnitev → dnevnik še vedno viden samo za branje.
10. Preveri konzolo (`browser_console_messages`) – brez napak.

## 7. Tveganja in odločitve

**Potrjene odločitve (uporabnik):**
- Kriterij 11: tuj uporabnik dobi **404**, napačna vloga ali lastnik pri POST dobi **403**.
- Datumov pred začetkom varstva **ne preverjamo** (spec tega ne zahteva).
- `POST` vrne **cel dnevnik**.

**Tveganja:**

1. **Stara koda v kontejnerju `api`.** Če kontejner teče, ima port 3000 in ročni preizkus bi
   tekel proti stari kodi brez dnevnika. Zato ga pred `npm run start:dev` ustavimo (razdelek 6).
2. **Odgovor POST = cel dnevnik** odstopa od običajnega REST vzorca; ob zelo dolgih varstvih bi
   bilo smiselno vračati le nov vnos.
3. **Časovni pas.** Brskalnik pošlje `YYYY-MM-DD`, ki se razčleni kot UTC polnoč. Primerjava po
   koledarskem dnevu v `Europe/Ljubljana` prepreči napačno zavrnitev okoli polnoči; Docker
   kontejner mora imeti podatke ICU (Node jih privzeto ima).
4. **Uporabnik z obema vlogama.** Lastnik, ki je tudi varuh, prestane `RolesGuard` pri POST, zato
   je preverjanje `sitterId` v servisu nujno (test B8).
5. **Brez testne infrastrukture za strani.** Trenutno obstaja le test komponente (`StatusSteps`);
   testa strani F3 in F4 zahtevata `vi.mock('../api/assignments')` in `MemoryRouter`. Ni
   `@testing-library/user-event` ali `jest-dom` – uporabimo `fireEvent` in navadne `expect`
   preverbe, brez novih odvisnosti.
6. **Ime avtorja.** Prikaz zahteva samo datum, opravilo in opombe; `authorId` vračamo, ime avtorja
   ne (v varstvu piše le en varuh). Če bo kasneje potrebno, dodamo `populate`.
7. Dokumentacija: `docs/03-podatkovni-model.md` ostane nespremenjena (shema se ne spreminja).
   Po potrditvi načrta pripravimo `tasks.md`.
