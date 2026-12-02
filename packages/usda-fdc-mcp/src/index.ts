#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { requireApiKey } from './config.js';
import { createFdcClient } from './fdc.js';
import { createServer } from './server.js';

async function main(): Promise<void> {
  let apiKey: string;
  try {
    apiKey = requireApiKey(process.env);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
  const server = createServer(createFdcClient({ apiKey }));
  await server.connect(new StdioServerTransport());
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : 'usda-fdc-mcp failed to start');
  process.exit(1);
});
