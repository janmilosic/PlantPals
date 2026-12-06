/**
 * MCP strežnik za PlantPals. Teče lokalno prek stdio in kliče obstoječi REST API backenda.
 * Okoljske spremenljivke: PLANTPALS_API_URL, PLANTPALS_AGENT_EMAIL, PLANTPALS_AGENT_PASSWORD.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { callApi } from './api.js';

const server = new McpServer({ name: 'plantpals', version: '0.1.0' });

/** Pokliče API in rezultat (ali napako) vrne agentu kot besedilo. */
async function run(action: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    const result = await action();
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  } catch (error) {
    return { isError: true, content: [{ type: 'text', text: `Napaka: ${(error as Error).message}` }] };
  }
}

// Orodje za branje
server.registerTool(
  'list_plants',
  {
    title: 'Seznam rastlin',
    description: 'Vrne vse rastline agentovega računa z ID-ji. Uporabi, ko potrebuješ ID rastline.',
  },
  () => run(() => callApi('GET', '/plants')),
);

// Orodji za pisanje
server.registerTool(
  'add_plant',
  {
    title: 'Dodaj rastlino',
    description: 'Ustvari novo rastlino in vrne njene podatke z ID-jem.',
    inputSchema: {
      name: z.string().min(1).max(60).describe('Ime rastline, npr. "Monstera"'),
      wateringFrequencyDays: z.number().int().min(1).max(365).describe('Zalivanje vsakih N dni (1–365)'),
      notes: z.string().max(1000).optional().describe('Navodila za varuha'),
    },
  },
  (plant) => run(() => callApi('POST', '/plants', plant)),
);

server.registerTool(
  'create_care_request',
  {
    title: 'Odpri zahtevo za varstvo',
    description:
      'Odpre zahtevo za varstvo izbranih rastlin v danem mestu in obdobju. ID-je rastlin dobiš z list_plants ali add_plant.',
    inputSchema: {
      city: z.string().min(1).describe('Mesto, npr. "Maribor"'),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Začetek varstva (YYYY-MM-DD)'),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Konec varstva (YYYY-MM-DD)'),
      plantIds: z.array(z.string()).min(1).describe('ID-ji rastlin (vsaj ena)'),
    },
  },
  (request) => run(() => callApi('POST', '/assignments', request)),
);

// Vir
server.registerResource(
  'data-model',
  'plantpals://data-model',
  {
    title: 'Podatkovni model PlantPals',
    description: 'Rastline, zahteve za varstvo in statusi.',
    mimeType: 'text/markdown',
  },
  (uri) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: 'text/markdown',
        text: `# PlantPals – podatkovni model

**Rastlina:** id, name (obvezno, do 60 znakov), wateringFrequencyDays (obvezno, celo število 1–365), notes.

**Zahteva za varstvo:** id, city, startDate, endDate (YYYY-MM-DD, konec ne pred začetkom),
plantIds (vsaj ena lastna rastlina), status.

**Statusi:** zahtevano → sprejeto → v_teku → vrnjeno → potrjeno; pred začetkom še preklicano.
Nova zahteva ima status zahtevano in je vidna varuhom v istem mestu.

Agent je uporabnik z vlogo lastnik: vidi in ureja samo svoje rastline in zahteve.`,
      },
    ],
  }),
);

await server.connect(new StdioServerTransport());
