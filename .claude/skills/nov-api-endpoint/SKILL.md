---
name: nov-api-endpoint
description: Dodajanje nove REST končne točke v NestJS backend PlantPals (DTO, service, controller) skupaj s klicem na frontendu in testi. Uporabi, ko naloga zahteva nov endpoint ali novo operacijo na obstoječem viru (npr. POST /api/assignments/:id/care-log).
---

# Nova API končna točka (NestJS + frontend)

Sledi korakom po vrsti. Za vzorec vedno najprej odpri podobno obstoječo kodo:
- DTO: `backend/src/plants/dto/plant.dto.ts`
- controller: `backend/src/assignments/assignments.controller.ts`
- service s preverjanjem lastništva: `backend/src/assignments/assignments.service.ts`
  (`findParticipantOrThrow`, `findOwnedOrThrow`, `transition`, `toPublic`)
- frontend API: `frontend/src/api/assignments.ts`

## 1. Pred začetkom
- Preberi uporabniško zgodbo v `docs/05-uporabniske-zgodbe.md` in si zapiši vse kriterije.
- Ugotovi: metodo in pot, katera vloga sme klicati (`UserRole.Owner`/`Sitter`/`Admin`),
  kdo je lastnik podatka, v katerem statusu varstva je operacija dovoljena.
- Če potrebuješ novo polje v shemi, ga samo **dodaj** (z `default`), obstoječih ne spreminjaj.

## 2. DTO (`<modul>/dto/<ime>.dto.ts`)
- En razred na vhod, `!` za obvezna polja, `?` za neobvezna z `@IsOptional()`.
- Nize obreži z `@Transform(trim)` (glej `plant.dto.ts`).
- Vsak validator ima sporočilo v slovenščini, npr.
  `@IsNotEmpty({ message: 'Opravilo je obvezno' })`.
- Datume validiraj z `@IsDateString({}, { message: '...' })`.

## 3. Service (poslovna logika)
- Metoda prejme `id` vira in `userId` iz žetona, nikoli zaupaj ID-ju uporabnika iz telesa zahteve.
- Najprej poišči vir in preveri dostop (obstoječi pomočniki `find...OrThrow`):
  - neveljaven ali neobstoječ ID → `NotFoundException` (404, sporočilo v slovenščini),
  - uporabnik ni udeleženec → enako `NotFoundException` (ne razkrivaj, da vir obstaja),
  - uporabnik je udeleženec, a nima pravice → `ForbiddenException` (403),
  - napačen status za to operacijo → `ConflictException` (409),
  - napačni podatki, ki jih DTO ne ujame → `BadRequestException` (400).
- Spremembe statusa samo prek `findTransition` / `transition` iz `assignment-transitions.ts`.
- Pri posodobitvi uporabi atomaren pogoj (npr. `findOneAndUpdate({ _id, status }, ...)`),
  da sočasna zahteva ne pokvari podatkov.
- Vrni javni objekt (`id` namesto `_id`, datumi kot `Date`), ne Mongoose dokumenta.

## 4. Controller
```ts
@Post(':id/<pot>')
@Roles(UserRole.Sitter)          // vloga iz zgodbe
@HttpCode(HttpStatus.CREATED)    // 201 za ustvarjanje, OK za ostale POSTe
create<Ime>(
  @CurrentUser() user: AuthUser,
  @Param('id') id: string,
  @Body() dto: <Ime>Dto,
) {
  return this.<modul>Service.<metoda>(id, user.userId, dto);
}
```
- Controller ne vsebuje logike, samo pokliče service.
- Pot brez predpone `/api` (doda jo `main.ts`). Endpoint je privzeto zaščiten z JWT.
- Statične poti (npr. `@Get('mine')`) morajo biti **nad** `@Get(':id')`.

## 5. Frontend API (`frontend/src/api/<vir>.ts`)
```ts
export async function create<Ime>(id: string, data: <Ime>Input): Promise<<Tip>> {
  const res = await api.post<<Tip>>(`/<vir>/${id}/<pot>`, data);
  return res.data;
}
```
- Tipe izvozi iz iste datoteke: datumi prihajajo kot `string`.
- Strani kličejo samo te funkcije, napake prikažejo z `getErrorMessages(err)`.

## 6. Testi
Uporabi skill `pisanje-testov`. Za vsak endpoint pokrij vsaj:
uspešen primer, napačno vlogo ali tujega uporabnika, napačen status, neveljaven vhod.

## 7. Preverjanje (obvezno)
```bash
cd backend && npm run lint && npm test && npm run build
cd ../frontend && npm run lint && npm test && npm run build
```
Ročni preizkus: `docker compose up -d mongo` in `docker compose stop api` (kontejner `api` ima
staro kodo in zaseda port 3000), nato `npm run start:dev` in `npm run dev`. Preveri s `curl`
ali Playwright MCP na `http://localhost:5173`. Če kaj pade, popravi in ponovi.