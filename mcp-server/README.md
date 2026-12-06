# PlantPals MCP strežnik

MCP strežnik, prek katerega kodirni agent (Claude Code) **uporablja** aplikacijo PlantPals.
Napisan je z uradnim TypeScript SDK, teče lokalno (stdio) in kliče obstoječi REST API backenda.

```
Claude Code ──MCP──▶ mcp-server ──HTTP + JWT──▶ backend /api ──▶ MongoDB
```

## Orodja in vir

| Ime | Vrsta | Kaj naredi | API |
|---|---|---|---|
| `list_plants` | orodje, branje | vrne rastline agenta z ID-ji | `GET /plants` |
| `add_plant` | orodje, pisanje | ustvari rastlino (`name`, `wateringFrequencyDays` 1–365, `notes?`) | `POST /plants` |
| `create_care_request` | orodje, pisanje | odpre zahtevo za varstvo (`city`, `startDate`, `endDate` v obliki YYYY-MM-DD, `plantIds`) | `POST /assignments` |
| `plantpals://data-model` | vir | opis rastline, zahteve in statusov | – |

Vhod vsakega orodja je opisan s shemo **zod**, zato strežnik neveljavne podatke zavrne, še preden
pokliče API. Napake API-ja (npr. *»Izbrane rastline ne pripadajo vam«*) dobi agent kot besedilo.

## Poverilnice

Strežnik se prijavi z **ločenim računom agenta** (vloga *Lastnik*) prek obstoječe prijave
`POST /api/auth/login`. Poverilnice prebere iz okoljskih spremenljivk, v repozitoriju jih ni:

| Spremenljivka | Pomen |
|---|---|
| `PLANTPALS_AGENT_EMAIL` | e-naslov računa agenta |
| `PLANTPALS_AGENT_PASSWORD` | geslo računa agenta |
| `PLANTPALS_API_URL` | naslov API-ja (privzeto `http://localhost:3000/api`) |

## Zagon

1. Zaženi aplikacijo (glej glavni README) in v njej registriraj račun agenta, npr. `agent@plantpals.si`.
2. Zgradi strežnik:
   ```bash
   cd mcp-server
   npm ci
   npm run build
   ```
3. V terminalu nastavi poverilnice in zaženi Claude Code v korenu repozitorija:
   ```bash
   export PLANTPALS_AGENT_EMAIL=agent@plantpals.si
   export PLANTPALS_AGENT_PASSWORD='geslo'
   claude
   ```
4. Odobri strežnik `plantpals` iz `.mcp.json` in preveri z `/mcp`.

## Primer uporabe z agentom

> Z MCP strežnikom plantpals dodaj rastlino Monstera (zalivanje vsakih 7 dni) in zanjo odpri
> zahtevo za varstvo v Mariboru od 20. do 27. decembra.

Agent pokliče `add_plant` (dobi ID rastline) in nato `create_care_request` z ID-jem te rastline.
Nova zahteva ima status *zahtevano* in je v aplikaciji vidna na strani Zahteve.
