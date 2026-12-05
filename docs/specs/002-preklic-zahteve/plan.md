# 002 – Preklic zahteve ali varstva: tehnični načrt

**Specifikacija:** [`spec.md`](./spec.md) · **Zgodba:** US-14 · **Veja:** `feat/002-preklic-zahteve`

## 1. Povzetek pristopa

- Pravili `zahtevano → preklicano` in `sprejeto → preklicano` (akter `owner`) že obstajata v
  `assignment-transitions.ts`, zato **pravil ne spreminjamo** in jih ne podvajamo.
- Status `preklicano`, oznaka in prikaz (`StatusSteps`, `.status-preklicano`) že obstajajo.
  **Sheme ne spreminjamo**, novih knjižnic ne dodajamo.
- Backend: nova metoda servisa `cancel()` je en klic obstoječe zasebne metode
  `transition(id, ownerId, AssignmentStatus.Cancelled)`, ki že izvede vse potrebno:
  1. `findParticipantOrThrow` → tuj uporabnik ali neveljaven ID **404**,
  2. `findTransition` → status brez pravila (v teku, vrnjeno, potrjeno, preklicano) **409**
     s slovenskim sporočilom »Prehod iz »v teku« v »preklicano« ni dovoljen«,
  3. preverjanje akterja `owner` → udeleženec, ki ni lastnik (dodeljeni varuh), **403**,
  4. atomaren `findOneAndUpdate({ _id, status: existing.status }, { $set: { status } })` →
     sočasna sprememba statusa **409**.
- Nova končna točka `POST /api/assignments/:id/cancel` po vzoru `start`/`return`/`confirm`
  (samo usmerjanje, `@Roles(UserRole.Owner)`, brez DTO – telo ni potrebno).
- Kriterij 5 (preklicana zahteva ni med odprtimi in nanjo se ni mogoče javiti) je že izpolnjen:
  `findOpenForSitter` in `apply` filtrirata po `status: zahtevano`. Kode ne spreminjamo,
  obnašanje samo pokrijemo s testom.
- Frontend: funkcija `cancelAssignment(id)` v `api/assignments.ts` in gumb »Prekliči varstvo«
  na `/requests/:id` (samo pri `zahtevano`/`sprejeto`), s potrditvijo prek `window.confirm`.
  Stran stanje zamenja z odgovorom API-ja, zato se status in skrit gumb pokažeta takoj.

## 2. Končna točka API-ja

### `POST /api/assignments/:id/cancel`

| | |
|---|---|
| Vloga | `@Roles(UserRole.Owner)`, `@HttpCode(HttpStatus.OK)` |
| Dostop | samo lastnik tega varstva, samo v statusu `zahtevano` ali `sprejeto` |
| Vhod | `:id` (ObjectId varstva), brez telesa |
| Odgovor `200` | posodobljen `PublicAssignment` s `status: 'preklicano'` |
| `403` | uporabnik nima vloge lastnik (`RolesGuard`, npr. čisti varuh) **ali** je udeleženec, ki ni lastnik (dodeljeni varuh z obema vlogama) – »Za to spremembo statusa nimate pravic« |
| `404` | neveljaven ID, varstvo ne obstaja ali uporabnik ni udeleženec – »Zahteva ne obstaja« |
| `409` | status `v_teku`, `vrnjeno`, `potrjeno` ali `preklicano` – »Prehod iz »…« v »preklicano« ni dovoljen«; ali se je status medtem spremenil |

## 3. Spremembe v backendu

### `backend/src/assignments/assignments.service.ts`
Ena nova javna metoda ob `startCare`/`returnCare`/`confirmReturn`:

```ts
async cancel(id: string, ownerId: string): Promise<PublicAssignment> {
  return this.transition(id, ownerId, AssignmentStatus.Cancelled);
}
```

### `backend/src/assignments/assignments.controller.ts`
Nova metoda za `confirm` (nad `@Get(':id')`):

```ts
@Post(':id/cancel')
@Roles(UserRole.Owner)
@HttpCode(HttpStatus.OK)
cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
  return this.assignmentsService.cancel(id, user.userId);
}
```

Brez sprememb: `assignment-transitions.ts`, shema, DTO, modul, `package.json`.

## 4. Spremembe v frontendu

### `frontend/src/api/assignments.ts`
```ts
export async function cancelAssignment(id: string): Promise<Assignment> {
  const res = await api.post<Assignment>(`/assignments/${id}/cancel`);
  return res.data;
}
```

### `frontend/src/pages/AssignmentDetailPage.tsx` (lastnik, `/requests/:id`)
- Konstanta `CANCELLABLE_STATUSES: AssignmentStatus[] = ['zahtevano', 'sprejeto']`
  (samo za prikaz gumba; o dovoljenosti odloča strežnik).
- Stanje `cancelling` in funkcija `handleCancel()` po vzoru `handleConfirm()`:
  1. `window.confirm('Ali res želite preklicati to varstvo? Dejanja ni mogoče razveljaviti.')`;
     ob »Prekliči« v dialogu se ne zgodi nič,
  2. `setAssignment(await cancelAssignment(id))` (brez dodatnega sporočila – zadošča oznaka
     `StatusSteps`),
  3. ob napaki `getErrorMessages(err)[0]` v `actionError` in `load()` (osvežitev statusa).
- Razdelek `card section add-role-card` z razlago in gumbom `btn-secondary btn-danger` z ikono
  `XCircle` iz `lucide-react`, besedilo »Prekliči varstvo« / »Preklicujem ...«; prikazan samo
  pri `CANCELLABLE_STATUSES.includes(assignment.status)`.
- Po preklicu status `preklicano` → `StatusSteps` pokaže »Varstvo je preklicano«, značka
  »Preklicano«, gumb za preklic in gumbi »Izberi« pri kandidatih (`canAssign`) izginejo sami.

Opomba: varuhova stran `/care/:id` in seznami (`RequestsPage`, `SitterAssignmentsPage`) status
`preklicano` že prikazujejo prek `STATUS_LABELS`/`StatusSteps`; sprememb ne potrebujejo.

## 5. Testi in pokritost kriterijev

Skupaj **8 testov** (6 backend, 2 frontend). Backend: Jest, uvoz iz `@jest/globals`, brez prave
baze. Frontend: Vitest + Testing Library, `fireEvent`, API zamenjan z `vi.mock`, `MemoryRouter`.

| # | Datoteka | Test (`it`) | Kriteriji |
|---|---|---|---|
| B1 | `assignment-transitions.spec.ts` | lastnik lahko prekliče zahtevo v statusu zahtevano ali sprejeto | 1, 2 |
| B2 | `assignment-transitions.spec.ts` | varstva v teku, vrnjenega, potrjenega ali že preklicanega ni mogoče preklicati | 6 |
| B3 | `assignments.service.spec.ts` | lastnik prekliče sprejeto varstvo, status se spremeni v preklicano (preveri pogoj in `$set` v `findOneAndUpdate`) | 1, 2 |
| B4 | `assignments.service.spec.ts` | preklic varstva v teku se zavrne s slovenskim sporočilom in ne spremeni statusa (`ConflictException`, `findOneAndUpdate` ni poklican) | 6 |
| B5 | `assignments.service.spec.ts` | dodeljeni varuh ne more preklicati varstva (`ForbiddenException`), tuj uporabnik dobi `NotFoundException` | 7 |
| B6 | `assignments.service.spec.ts` | na preklicano zahtevo se varuh ne more javiti (`apply` → `ConflictException`) | 5 |
| F1 | `pages/AssignmentDetailPage.test.tsx` | lastnik po potrditvi prekliče zahtevo, stran takoj pokaže status preklicano in gumba za preklic ni več; brez potrditve se API ne pokliče | 3, 4 |
| F2 | `pages/AssignmentDetailPage.test.tsx` | gumba za preklic ni, ko je varstvo v teku, vrnjeno, potrjeno ali preklicano | 6 |

Pokritost kriterijev:

| Kriterij | Testi |
|---|---|
| 1 – preklic v statusu zahtevano ali sprejeto | B1, B3 |
| 2 – status postane preklicano | B1, B3 |
| 3 – potrditev pred preklicem | F1 |
| 4 – takojšen prikaz statusa, gumb izgine | F1 |
| 5 – ni med odprtimi, javljanje ni mogoče | B6 (`apply`); filter `findOpenForSitter` po `zahtevano` obstaja, preverimo s Playwright |
| 6 – v teku/vrnjeno/potrjeno/preklicano zavrnjeno, gumba ni | B2, B4, F2 |
| 7 – varuh 403, tujec 404 | B5 (403 za čisto vlogo varuh zagotavlja obstoječi `RolesGuard`, pokrit v `roles.guard.spec.ts`) |

Opombe za teste:
- Obstoječi lažen model v `assignments.service.spec.ts` vrača iz `findOneAndUpdate` samo
  `{ exec }`; `transition` kliče `.populate(POPULATE_ALL).exec()` in `toPublic` bere še
  `plantIds`, `applicants`, `city`, datume. Za teste preklica dodamo v isti datoteki nov
  `describe('Preklic varstva – service')` z lastno pomožno `setupCancel()` (lažen dokument z
  vsemi polji za `toPublic`, `findOneAndUpdate` → `{ populate: () => ({ exec }) }`,
  `findById` → `{ exec }` za B6). Obstoječih testov dnevnika ne spreminjamo.
- F1: `vi.spyOn(window, 'confirm')` najprej vrne `false` (API ni poklican), nato `true`.
- V obstoječem `vi.mock('../api/assignments')` v `AssignmentDetailPage.test.tsx` dodamo
  `cancelAssignment: vi.fn()`; obstoječi test (status `v_teku`) ostane nespremenjen.

## 6. Preverjanje s Playwright MCP

Priprava (enako kot pri 001):
1. `docker compose up -d mongo`, nato `docker compose stop api` (kontejner `api` ima staro kodo
   in zaseda port 3000); `docker compose ps` – `mongo` teče, `api` ustavljen.
2. `cd backend && npm run start:dev`, `cd frontend && npm run dev`.
3. `curl http://localhost:3000/api/health`; `POST /api/assignments/x/cancel` brez žetona vrne
   **401** (ne 404) → teče nova koda.

Potek:
1. Prijava `lastnik.test@plantpals.si` in `varuh.test@plantpals.si` (geslo `Test12345!`;
   registracija, če ne obstajata). Varuh ima mesto in razpoložljivost, ki zajema obdobje zahtev.
2. Lastnik ustvari zahtevo A. Varuh jo vidi na `/care` med odprtimi zahtevami.
3. Lastnik na `/requests/:id` klikne »Prekliči varstvo«, v dialogu izbere »Prekliči«
   (`browser_handle_dialog` z `accept: false`) → status ostane `zahtevano`.
4. Ponovi in potrdi → takoj značka »Preklicano«, »Varstvo je preklicano«, gumba ni (brez osvežitve).
5. Varuh osveži `/care` → zahteve A ni več med odprtimi. `browser_evaluate`:
   `POST /api/assignments/A/apply` z varuhovim žetonom → **409**.
6. Lastnik ustvari zahtevo B, varuh se javi, lastnik ga izbere (`sprejeto`). Varuh z
   `browser_evaluate` pošlje `POST /api/assignments/B/cancel` → **403**. Lastnik prekliče B → uspe.
7. Lastnik ponovno pošlje preklic za A z `browser_evaluate` → **409** s slovenskim sporočilom.
8. (Če obstaja varstvo `v_teku`/`vrnjeno`/`potrjeno` iz preizkusa 001) na `/requests/:id`
   gumba za preklic ni.
9. Konzola (`browser_console_messages`) brez napak.

Po preizkusu ustavimo razvojna strežnika, kontejnerja `api` ne zaganjamo znova.

### Rezultat preizkusa (5. 12. 2026)

Vsi koraki uspešni, popravki kode niso bili potrebni. Testni podatki (rastlina, zahtevi A in B,
javljanje in dodelitev pri B) so bili pripravljeni prek API-ja v brskalniku, preklic pa prek vmesnika.

| Korak | Rezultat |
|---|---|
| 0 – priprava | `/api/health` ok, `POST /cancel` brez žetona → 401 |
| 2 – varuh vidi A med odprtimi | da (`/requests`, »Zahteve drugih lastnikov«) |
| 3 – zavrnjen dialog | status ostane `zahtevano` (tudi v bazi) |
| 4 – potrjen preklic A | takoj »Preklicano«, gumb izgine, brez osvežitve |
| 5 – A po preklicu | ni med odprtimi; `apply` → 409 »Zahteva ni več odprta za javljanje« |
| 6 – B (`sprejeto`) | varuhov preklic → 403 (`RolesGuard`, »Nimate pravic za to dejanje«); lastnikov preklic prek vmesnika uspe |
| 7 – ponoven preklic A | 409 »Prehod iz »preklicano« v »preklicano« ni dovoljen«; neznan ID → 404 |
| 8 – potrjeno varstvo | gumba za preklic ni |
| 9 – konzola | samo pričakovane napake omrežja (401 `/auth/me` pred prijavo, `favicon.ico`, namerno zavrnjene zahteve); brez napak JS |
| odločitev 5 | varuh vidi B v `/assignments/sitting` s statusom `preklicano` |

Opažanje: po preklicu sta bili na strani skoraj enaki besedili – sporočilo
»Varstvo je preklicano.« in oznaka `StatusSteps` »Varstvo je preklicano«. Po odločitvi
uporabnika je sporočilo odstranjeno, ostane samo oznaka `StatusSteps`.

## 7. Tveganja in odločitve

**Potrjene odločitve (uporabnik):**
- Potrditev preklica z **`window.confirm`** (brez lastnega modalnega dialoga).
- Pri nedovoljenem statusu ostane **splošno sporočilo prehoda** iz `transition()`
  (»Prehod iz »…« v »preklicano« ni dovoljen«).
- **Vrstni red preverjanj** v `transition()` ostane: najprej pravilo (409), nato akter (403).
- **»Pred začetkom« pomeni po statusu** (`zahtevano`, `sprejeto`); `startDate` ne preverjamo.
- **Varuh vidi preklicano varstvo** v »Moja varstva« s statusom »Preklicano«; kandidati in
  `sitterId` ostanejo shranjeni.

**Tveganja:**

1. **Uporaba `transition()` namesto nove logike.** Vrstni red preverjanj v `transition` je
   najprej pravilo (409), nato akter (403). Posledica: udeleženec, ki ni lastnik, pri varstvu
   v teku dobi 409 namesto 403. Čisti varuh tja sploh ne pride (`RolesGuard` → 403), zato to
   zadeva le uporabnika z obema vlogama, ki je dodeljeni varuh. Ne spreminjamo.
2. **Sporočilo za kriterij 6** je splošno sporočilo prehoda (»Prehod iz »v teku« v »preklicano«
   ni dovoljen«). Je v slovenščini in enotno z ostalimi prehodi; posebnega sporočila ne dodajamo.
3. **`window.confirm`** je najpreprostejša potrditev brez nove odvisnosti in je enostavna za
   test (`vi.spyOn`). Vizualno ni usklajena z ostalim vmesnikom.
4. **»Pred začetkom« = po statusu.** Preklic je dovoljen v `sprejeto` tudi po `startDate`, če
   varuh varstva še ni začel (spec omejuje samo status).
5. **Kandidati in dodeljeni varuh ostanejo shranjeni** na preklicanem varstvu (`applicants`,
   `sitterId`); varuh preklicano varstvo vidi v »Moja varstva« s statusom »Preklicano«.
   Obvestil ni (izven obsega).
6. **Stara koda v kontejnerju `api`** – glej razdelek 6.
7. Dokumentacija: `docs/03-podatkovni-model.md` ostane nespremenjena.
