# 001 – Dnevnik oskrbe

**Uporabniški zgodbi:** US-10, US-11 (`docs/05-uporabniske-zgodbe.md`)

## Namen

Varuh med varstvom beleži opravljeno oskrbo (zalivanje, gnojenje …), lastnik pa te vnose
spremlja in tako ve, da so njegove rastline oskrbovane.

**Obstoječe stanje:** shema vnosa `CareLogEntry { date, authorId, task, notes }` je že vgnezdena
v `CareAssignment.careLog`, manjkajo pa API, logika in prikaz. Lastnik vidi varstvo na `/requests/:id`,
varuh na `/care/:id`.

## Uporabniški zgodbi

- **US-10:** Kot varuh želim med varstvom dodajati vnose v dnevnik oskrbe, da lastnik vidi, kaj sem naredil in kdaj.
- **US-11:** Kot lastnik želim spremljati dnevnik oskrbe svojega varstva, da vem, da so moje rastline dejansko oskrbovane.

## Kriteriji sprejemljivosti

**Vnos (varuh)**
1. Vnos lahko doda samo **dodeljeni varuh** varstva in samo, ko je varstvo **v teku**.
2. Vnos vsebuje **datum** (obvezen, ne v prihodnosti), **opravilo** (obvezno, največ 100 znakov)
   in **opombe** (neobvezne, največ 1000 znakov).
3. Avtor vnosa je samodejno prijavljeni varuh.
4. Dodan vnos se takoj prikaže v dnevniku, brez ponovnega nalaganja strani.
5. Napačen vnos se zavrne s sporočilom v slovenščini.

**Pregled (lastnik in varuh)**
6. Lastnik in dodeljeni varuh vidita vse vnose dnevnika, urejene kronološko
   (datum, opravilo, opombe).
7. Če ni vnosov, se prikaže **»Zaenkrat ni vnosov«**.
8. Lastnik vidi nove vnose ob osvežitvi strani.

**Omejitve**
9. Lastnik vnosov ne more dodajati, urejati ali brisati.
10. Ko je varstvo vrnjeno ali potrjeno, novih vnosov ni mogoče dodati.
11. Kdor ni lastnik ali dodeljeni varuh, dnevnika ne vidi; napačna vloga dobi HTTP 403.

## Izven obsega

Urejanje in brisanje vnosov, fotografije, obvestila, vnosi po posamezni rastlini, osveževanje v realnem času.

## Kakovost

- Vsak kriterij je pokrit z vsaj enim testom.
- `npm run lint`, `npm test` in `npm run build` uspejo v obeh mapah; cevovod ostane zelen.
- Delovanje je preverjeno s Playwright MCP: varuh doda vnos, lastnik ga vidi.