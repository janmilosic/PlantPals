---
name: pisanje-testov
description: Pisanje enotskih testov po konvencijah PlantPals, Jest za backend (*.spec.ts) in Vitest + Testing Library za frontend (*.test.ts/x). Uporabi, ko dodajaš ali spreminjaš poslovno logiko, DTO, service, guard, API funkcijo ali React komponento.
---

# Pisanje testov (PlantPals)

## Splošna pravila
- Test je datoteka **poleg** testirane datoteke:
  backend `ime.spec.ts`, frontend `Ime.test.tsx` / `ime.test.ts`.
- `describe` = kaj testiramo (slovensko, npr. `'Dnevnik oskrbe'`),
  `it` = poved o pričakovanem obnašanju (npr. `'varuh lahko doda vnos med varstvom'`).
- En test preverja eno obnašanje. Brez `it.skip`, `it.only` in praznih testov.
- Brez prave baze in omrežja: testiraj čiste funkcije ali uporabi lažne (mock) objekte.
- Vsak kriterij sprejemljivosti iz zgodbe naj ima vsaj en test.
- Število testov naj bo sorazmerno z velikostjo funkcionalnosti: za majhno spremembo
  (ena končna točka in gumb) okoli 5–10 testov, en test na kriterij in robni primer, ne na vsako vrstico.
- Test mora pasti, če koda ne deluje pravilno. Lažni model naj ne vrača rezultata, ki test
  naredi trivialen; preveri tudi, **s čim** je bil model poklican (`toHaveBeenCalledWith`).

## Backend (Jest)
Uvoz vedno izrecno:
```ts
import { describe, expect, it, jest } from '@jest/globals';
```

**Čista funkcija** (najbolj zaželeno – logiko, ki jo je mogoče, izloči v funkcijo):
glej `src/assignments/assignment-transitions.spec.ts`.

**DTO validacija**: glej `src/plants/dto/plant.dto.spec.ts`
(`plainToInstance` + `validate`, preveri `error.property`).

**Guard**: glej `src/auth/guards/roles.guard.spec.ts` (lažen `ExecutionContext`).

**Service z Mongoose modelom**: model zamenjaj z lažnim objektom, ki vrača verige z `exec()`:
```ts
const doc = { _id: new Types.ObjectId(), status: AssignmentStatus.InProgress, /* ... */ };
const model = {
  findOne: jest.fn(() => ({ exec: async () => doc })),
  findOneAndUpdate: jest.fn(() => ({ populate: () => ({ exec: async () => doc }) })),
};
// konstruktor: (model, plantsService, usersService): odvisnosti, ki jih test ne rabi, so {}
const service = new AssignmentsService(model as never, {} as never, {} as never);
await expect(service.metoda(id, userId, dto)).rejects.toThrow(ForbiddenException);
```
Preverjaj tip izjeme (`NotFoundException`, `ForbiddenException`, `ConflictException`)
in, kjer je pomembno, s čim je bil model poklican (`toHaveBeenCalledWith`).

## Frontend (Vitest + Testing Library)
```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

afterEach(cleanup); // Vitest v tem projektu nima globals, zato strani ne počisti sam
```
- **Funkcije** (npr. `src/auth/homePath.ts`, `src/api/errors.ts`): kliči in primerjaj rezultat.
- **Komponente**: `render(<Komponenta ... />)`, nato `screen.getByText(...)` ali
  `container.querySelectorAll(...)`. Glej `src/components/StatusSteps.test.tsx`.
- **Klici API-ja**: modul zamenjaj z `vi.mock('../api/<vir>', () => ({ ... }))`,
  ne kliči pravega strežnika.
- Komponenta z `Link`/`useNavigate` mora biti ovita v `MemoryRouter`.
- Preverjaj, kar vidi uporabnik (besedilo, gumbi, sporočilo za prazen seznam),
  ne notranjega stanja komponente.
  - Pri potrditvenih dialogih uporabi `vi.spyOn(window, 'confirm').mockReturnValue(true | false)`
  in preveri obe poti (potrjeno in zavrnjeno).

## Zagon
```bash
cd backend && npm test          # ali: npx jest src/<pot>.spec.ts
cd frontend && npm test         # ali: npx vitest run src/<pot>.test.tsx
```
Po pisanju testov poženi še `npm run lint`. Test, ki pade, najprej razumi:
napaka je lahko v kodi, ne v testu – testa ne prilagajaj napačnemu obnašanju.