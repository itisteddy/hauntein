import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { FdcClient } from './fdc.js';
import { verifyFoodList } from './verify.js';

const text = (value: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
});
const failure = (message: string) => ({
  isError: true,
  content: [{ type: 'text' as const, text: message }],
});

async function guarded(run: () => Promise<unknown>) {
  try {
    return text(await run());
  } catch (e) {
    return failure(e instanceof Error ? e.message : 'Unknown error');
  }
}

export function createServer(client: FdcClient): McpServer {
  const server = new McpServer({ name: 'usda-fdc', version: '0.1.0' });

  server.registerTool(
    'search_foods',
    {
      description:
        'Search USDA FoodData Central. Returns fdcId, description, dataType and protein per 100 g.',
      inputSchema: {
        query: z.string().min(1),
        dataType: z.array(z.string()).optional(),
        pageSize: z.number().int().min(1).max(50).optional(),
      },
    },
    ({ query, dataType, pageSize }) => guarded(() => client.searchFoods(query, dataType, pageSize)),
  );

  server.registerTool(
    'get_food',
    {
      description: 'Look up one FDC food by fdcId. Returns null when the id does not exist.',
      inputSchema: { fdcId: z.number().int().positive() },
    },
    ({ fdcId }) => guarded(() => client.getFood(fdcId)),
  );

  server.registerTool(
    'protein_per_100g',
    {
      description: 'Protein (nutrient number 203) in grams per 100 g for an fdcId.',
      inputSchema: { fdcId: z.number().int().positive() },
    },
    ({ fdcId }) =>
      guarded(async () => {
        const food = await client.getFood(fdcId);
        return { fdcId, exists: food !== null, proteinPer100g: food?.proteinPer100g ?? null };
      }),
  );

  server.registerTool(
    'verify_food_list',
    {
      description:
        'Check a curated-food JSON file against FDC: per entry, whether the fdcId exists and whether the stored protein per 100 g is within 0.5 g.',
      inputSchema: { path: z.string().min(1) },
    },
    ({ path }) => guarded(() => verifyFoodList(client, path)),
  );

  return server;
}
