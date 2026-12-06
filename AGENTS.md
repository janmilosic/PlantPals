# AGENTS.md
 
PlantPals je spletna aplikacija za začasno varstvo sobnih rastlin, kjer lastnik odpre zahtevo za varstvo, varuh v istem kraju in obdobju se javi, lastnik ga dodeli. Imamo en repozitorij z ločenim backendom in frontendom.
 
## Ukazi za namestitev in zagon
 
Vsi ukazi se izvajajo v mapi backend/ ali frontend/.
 
| Namen | Backend (backend/) | Frontend (frontend/) |
|---|---|---|
| Namestitev | `npm ci` | `npm ci` |
| Razvojni zagon | `npm run start:dev` (port 3000) | `npm run dev` (port 5173) |
| Lint | `npm run lint` | `npm run lint` |
| Testi | `npm test` | `npm test` |
| Testi s pokritostjo | `npm run test:cov` | `npm run test:cov` |
| Gradnja | `npm run build` | `npm run build` |
 
Baza in API sta v Dockerju: `docker compose up -d` (MongoDB na portu 27017, API na portu 3000).
Za `npm run start:dev` mora teči vsaj MongoDB: `docker compose up -d mongo`.
Preverjanje, ali API teče: `curl http://localhost:3000/api/health`.

Pozor: `docker compose up -d` zažene tudi kontejner `api` s **staro** (zgrajeno) kodo na portu 3000.
Za razvoj in ročni preizkus nove kode ga ustavi (`docker compose stop api`), MongoDB naj teče naprej.
 
## Struktura
 
```
PlantPals/
├── backend/                      NestJS API, vse poti imajo predpono /api
│   └── src/
│       ├── <modul>/              en modul na področje: auth, users, plants, assignments, health
│       │   ├── *.controller.ts   HTTP končne točke (samo usmerjanje, brez logike)
│       │   ├── *.service.ts      poslovna logika in dostop do MongoDB (Mongoose)
│       │   ├── dto/              vhodni podatki z dekoratorji class-validator
│       │   └── schemas/          Mongoose sheme
│       ├── assignments/
│       │   └── assignment-transitions.ts   pravila prehodov statusov varstva
│       └── auth/
│           └── decorators/       @Public(), @Roles(...), @CurrentUser()
├── frontend/
│   └── src/
│       ├── api/                  klici API-ja (en modul na vir, Axios klient v client.ts)
│       ├── pages/                strani (ena komponenta na stran), poti v App.tsx
│       ├── components/           ponovno uporabljive komponente
│       └── auth/                 AuthContext, zaščita poti po vlogah
├── mcp-server/                   MCP strežnik za uporabo aplikacije prek API-ja (glej mcp-server/README.md)
├── docs/                         dokumentacija projekta (glej spodaj)
└── .github/
    └── workflows/
        └── ci-cd.yml             CI/CD: lint, build, test, deploy
```
 
## Dokumentacija
 
- `docs/05-uporabniske-zgodbe.md`: uporabniške zgodbe s kriteriji sprejemljivosti. **Preberi pred implementacijo vsake funkcionalnosti** in preveri vse kriterije zgodbe.
- `docs/03-podatkovni-model.md`: entitete in polja. Preberi pred spremembo sheme.
- `docs/adr/`: arhitekturne odločitve. Preberi, preden predlagaš novo knjižnico ali spremembo arhitekture.
- `docs/02-funkcionalnosti-in-obseg.md`: kaj je v obsegu MVP in kaj ne.
- `docs/specs/<nnn>-<ime>/`: specifikacija (`spec.md`), načrt (`plan.md`) in naloge (`tasks.md`)
  za funkcionalnost, ki jo razvijaš. Delaj po `tasks.md` in naloge sproti označi kot opravljene.
 
## Konvencije
 
- Jezik kode in komentarjev: **TypeScript**, identifikatorji v angleščini, komentarji in
  sporočila uporabniku (napake, besedila v vmesniku) v **slovenščini**.
- Slog: enojni narekovaji, podpičja, 2 presledka zamika.
- Vse datoteke (tudi `.md`) vedno urejaj z orodji za urejanje (Edit/Write), nikoli z ukazi
  lupine (`echo >>`, `printf >>`, `sed -i`, `cat >`) ali skriptami (Python, Node). Samo tako
  se sproži hook za ESLint in uporabnik vidi vsako spremembo.
- Backend:
  - Nova funkcionalnost = nov modul ali razširitev obstoječega (controller, service, dto, schemas).
  - Vsaka končna točka je privzeto zaščitena z JWT; vlogo omeji z `@Roles(UserRole.X)`,
    prijavljenega uporabnika dobiš z `@CurrentUser() user: AuthUser`.
  - Vhodne podatke validiraj z DTO in class-validator, sporočila napak v slovenščini.
  - Service vrača "javne" objekte (`id` namesto `_id`, brez internih polj), npr. `toPublic()`.
  - Napake: `NotFoundException` (404), `ForbiddenException` (403), `BadRequestException` (400),
    `ConflictException` (409). Lastništvo vedno preveri v servisu.
  - Spremembe statusa varstva samo prek pravil v `assignment-transitions.ts`.
- Frontend:
  - Klici API-ja samo prek funkcij v `src/api/*.ts` (nikoli neposredno `axios` v strani).
  - Napake prikaži z `getErrorMessages(err)` iz `src/api/errors.ts`.
  - Ikone iz `lucide-react`, ne emojiji.
- Poimenovanje datotek: backend `kebab-case` (`care-log.dto.ts`), frontend komponente in strani
  `PascalCase.tsx`, ostalo `camelCase.ts`.
- Testi:
  - Backend: Jest, datoteka `*.spec.ts` ob testirani datoteki, uvoz `describe/it/expect` iz `@jest/globals`.
  - Frontend: Vitest + Testing Library, datoteka `*.test.ts(x)` ob testirani datoteki.
  - Imena testov so povedi v slovenščini, ki opišejo pričakovano obnašanje.
  - Testiraj poslovno logiko brez prave baze (mock modela ali čiste funkcije).
- Commiti: kratko sporočilo v slovenščini.
- Delo izvajaj vedno v ločeni veji, v `main` samo prek pull requesta.
 
## Pred oddajo spremembe
 
Preden zaključiš nalogo ali predlagaš commit, v obeh mapah, ki si ju spremenil, poženi:
 
```bash
npm run lint && npm test && npm run build
```
 
Vsi ukazi morajo uspeti. Če kaj pade, napako popravi in ukaze poženi znova. Nikoli ne izklopi
pravila ESLint ali ne preskoči testa, da bi cevovod uspel. Za novo logiko dodaj teste.
 
## Omejitve in varnost
 
Brez potrditve uporabnika **ne spreminjaj**:
- `.github/workflows/` (CI/CD cevovod),
- `docker-compose.yml`, `backend/Dockerfile`, `backend/Dockerfile.deploy`,
- `.env.example` datotek in konfiguracije okolja,
- `.claude/settings.json`, `.mcp.json`, `AGENTS.md`,
- obstoječih Mongoose shem na način, ki odstrani ali preimenuje polje,
- `package.json` odvisnosti (nove knjižnice samo po `docs/adr/`).
 
Prepovedano:
- branje ali spreminjanje `.env` datotek, zasebnih ključev (`*.pem`, `*.key`) in skrivnosti,
- `rm -rf`, `git push --force`, `git reset --hard`, `sudo`,
- `git push` na `main` in združevanje pull requestov, to naredi uporabnik.
 
Po vsakem urejanju datoteke `.ts`/`.tsx` hook samodejno zažene ESLint na tej datoteki;
če javi napake, jih popravi.
 
## Orodja
 
- **Playwright MCP** (`.mcp.json`): brskalnik za preverjanje vmesnika. Po spremembi strani
  (backend in frontend morata teči) odpri `http://localhost:5173` in preveri, ali stran deluje.
  Testne uporabnike ustvari prek strani Registracija (npr. `lastnik.test@plantpals.si` in
  `varuh.test@plantpals.si`, geslo `Test12345!`); gesel iz `.env` ne uporabljaj.
  Če uporabnik že obstaja, se samo prijavi. Po registraciji se je treba prijaviti posebej.
- **PlantPals MCP** (`mcp-server/`, strežnik `plantpals`): uporaba aplikacije prek API-ja kot
  ločen uporabnik agent (rastline, zahteve za varstvo). Poverilnice so v okoljskih spremenljivkah.
- **Skills** v `.claude/skills/`: `nov-api-endpoint` (dodajanje končne točke v NestJS),
  `pisanje-testov` (testi po konvencijah projekta). Uporabi ju ko delaš na določeni funkcionalnosti.
 