import assert from 'node:assert/strict';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../src/server';
import { sampleFarm, TOOLS } from '../src/tools';

const farm = sampleFarm('2026-12-01');

async function connect() {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '1' });
  await Promise.all([createServer(() => farm).connect(serverSide), client.connect(clientSide)]);
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const reply = await client.callTool({ name, arguments: args });
    const text = (reply.content as { text: string }[])[0]!.text;
    return { failed: reply.isError === true, text };
  };
  return { client, call };
}

test('every tool is listed and marked read-only', async () => {
  const { client } = await connect();
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), TOOLS.map((t) => t.name).sort());
  assert.ok(tools.every((t) => t.annotations?.readOnlyHint === true));
  await client.close();
});

test('answers come from the shared farm figures', async () => {
  const { client, call } = await connect();
  const attention = JSON.parse((await call('what_needs_attention')).text);
  assert.equal(attention[0].priority, 'urgent');
  assert.equal(attention[0].pond, 'Pond 4');

  const ranked = JSON.parse((await call('compare_ponds', { measure: 'fcr', stage: 'running' })).text);
  assert.equal(ranked.crops.length, 7);
  assert.equal(ranked.crops[0].standing, 'best');

  const history = JSON.parse((await call('pond_history', { pond: 'pond 3' })).text);
  assert.deepEqual(history.map((c: { stage: string }) => c.stage), ['running', 'finished']);
  const money = JSON.parse((await call('money_summary')).text);
  assert.ok(money.finished.profitRupees > 0);
  await client.close();
});

test('wrong input is refused or explained, never guessed', async () => {
  const { client, call } = await connect();
  assert.ok((await call('compare_ponds', { measure: 'luck', stage: 'running' })).failed);
  assert.match((await call('pond_history', { pond: 'Pond 99' })).text, /No pond named/);
  await client.close();
});
