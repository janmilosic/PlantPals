# 002 – Preklic zahteve ali varstva

**Uporabniška zgodba:** US-14 (`docs/05-uporabniske-zgodbe.md`)

## Namen

Lastnik lahko prekliče zahtevo za varstvo ali že dogovorjeno varstvo, če odsotnost odpade
ali varstva ne potrebuje več, dokler se varstvo še ni začelo.

**Obstoječe stanje:** pravila prehoda `zahtevano → preklicano` in `sprejeto → preklicano`
(izvede ga lastnik) že obstajajo v `assignment-transitions.ts`, status `preklicano` in njegov
prikaz (`StatusSteps`) prav tako. Manjkata končna točka API-ja in gumb v vmesniku.
Lastnik vidi varstvo na `/requests/:id`.

## Uporabniška zgodba

- **US-14:** Kot lastnik želim preklicati zahtevo ali varstvo pred začetkom, da se umakne,
  če odsotnost odpade ali varstva ne potrebujem več.

## Kriteriji sprejemljivosti

1. Lastnik lahko prekliče varstvo, ki je v statusu zahtevano ali sprejeto.
2. Ob preklicu se status spremeni v preklicano.
3. Pred preklicem mora lastnik dejanje potrditi.
4. Po preklicu stran takoj prikaže status »preklicano«, gumb za preklic pa izgine.
5. Preklicana zahteva se varuhom ne prikazuje več med odprtimi zahtevami in nanjo se ni
   mogoče javiti.
6. Varstva v statusu v teku, vrnjeno**, potrjeno ali preklicano ni mogoče preklicati;
   sistem zahtevo zavrne s sporočilom v slovenščini, gumba za preklic v teh statusih ni.
7. Preklic lahko izvede samo lastnik tega varstva; varuh dobi HTTP 403, tuj uporabnik 404.

## Izven obsega

Preklic s strani varuha, razlog preklica, obvestila varuhu, brisanje preklicanih zahtev.

## Kakovost

- Vsak kriterij je pokrit z vsaj enim testom.
- `npm run lint`, `npm test` in `npm run build` uspejo v obeh mapah; cevovod ostane zelen.
- Delovanje je preverjeno s Playwright MCP: lastnik prekliče zahtevo, varuh je ne vidi več.