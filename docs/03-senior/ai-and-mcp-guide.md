# Adding AI and MCP to AquaFlow, step by step

Status: **guide with a working first step**. AI features are still deferred in the plan (ADR-014); using anything here in the product needs that decision changed. The code in `apps/mcp` reads the invented sample farm only.

## 1. The two words

- **MCP (Model Context Protocol)** is a standard plug. You write a *server* that offers *tools* (small functions with a description). Any MCP client (Claude Code, Claude Desktop and others) can then call them. You do not pay per call for the server itself; the client's model usage is billed to whoever runs the client.
- **An AI feature** is your own product calling a model, for example through the Claude API, inside your app or web dashboard. You pay for each request and you own the screen, the limits and the mistakes.

Both can share one set of tools. That is how `apps/mcp` is built.

```mermaid
flowchart LR
  C[Claude Code / Desktop] -->|MCP| S[server.ts]
  Q[ask.ts: your code] -->|Claude API| M[Claude]
  S --> T[tools.ts]
  M -->|asks for a tool| T
  T --> F["@aquaflow/farm: same figures as the dashboard"]
```

## 2. Different points of view

| Who | What they want | What AI should do | What it must not do |
|---|---|---|---|
| Pond worker | enter data with wet hands | speak an entry, confirm, save | save without confirmation |
| Farm owner | "what needs me today?" | answer from own records, in English or Telugu | invent a figure, give a diagnosis |
| Technician | spot trouble early | summarise water trends, screen photos with a warning | prescribe medicine |
| Knight21 (operator) | a feature worth paying for | meter use per company, cap cost | leak one company's data to another |
| Developer | small, testable pieces | read-only tools over tested calculations | let a model do arithmetic or write to the database |
| Lawyer | lawful use of data | consent before farm data leaves your servers | send names and numbers without a notice |

## 3. Which AI features, in what order

| Order | Feature (requirement) | What it needs | Honest readiness |
|---|---|---|---|
| 1 | Ask my farm (AI-02) | tools like the ones here, a screen, permission checks | closest: the data and calculations exist |
| 2 | Daily summary in plain words | the attention list, a template, a model to phrase it | easy; a template without AI may be enough |
| 3 | Voice entry (AI-01) | a speech-to-text service for Telugu (Claude does not take audio here), then a model to fill the form, then confirmation | medium; needs about 200 recorded phrases to test (G-39) |
| 4 | Shrimp photo screening (AI-03, AI-07) | photo upload (not built), labelled photos, a vet or technician to judge answers | risky; do not ship without measured accuracy |
| 5 | Feed advice (AI-04) | a feeding table signed by an adviser first | rules first, AI later |
| 6 | Weight and risk prediction (AI-05, AI-06) | 50 or more finished crops of real data (G-39) | not possible yet |

Everything must keep working with AI switched off (AI-08).

## 4. Hands on

Run these from the project folder.

### Step 1: run the MCP server

```powershell
npm install
```

```powershell
npm run build
```

```powershell
npm test -w @aquaflow/mcp
```

### Step 2: look at it with the inspector

The MCP Inspector is a web page for calling tools by hand. `npx` downloads it the first time.

```powershell
npx @modelcontextprotocol/inspector node apps/mcp/dist/src/server.js
```

List the tools, call `what_needs_attention`, then `compare_ponds` with `measure` = `fcr` and `stage` = `running`.

### Step 3: connect it to Claude

Claude Code, from the project folder in your own terminal:

```powershell
claude mcp add aquaflow-sample -- node "$PWD/apps/mcp/dist/src/server.js"
```

Claude Desktop: add this to its MCP configuration file (Settings, Developer, Edit config), with your own full path, then restart it.

```json
{
  "mcpServers": {
    "aquaflow-sample": { "command": "node", "args": ["C:/path/to/aqua/apps/mcp/dist/src/server.js"] }
  }
}
```

Then ask: *Which pond needs me today, and why?* · *Compare running ponds on cost per kg.* · *How did Pond 3 do last crop?* Check each answer against the dashboard's sample farm.

### Step 4: add your own tool

In `apps/mcp/src/tools.ts`, add to `TOOLS`:

```ts
tool({
  name: 'stock_in_store',
  description: 'Quantity and value of each product in each farm store. Use for questions about stock or feed left.',
  input: {},
  run: (farm) =>
    farm.stock.lines.map((line) => ({
      farm: farm.data.nameOf('farm', line.farmId),
      product: farm.data.nameOf('product', line.productId),
      quantity: line.quantity / 1000,
      unit: farm.data.find('product', line.productId)?.unit,
      valueRupees: line.valuePaise / 100,
    })),
}),
```

Add a test in `apps/mcp/test/tools.test.ts`, run step 1 again and restart the client. Rules for a good tool: say in the description *when* to use it; put units in field names; return `null` for "not recorded"; refuse bad input instead of guessing.

### Step 5: call Claude from your own code

`apps/mcp/src/ask.ts` does this with the same tools. It uses model `claude-opus-5-5`, the SDK's tool runner (beta), a limit of 8 rounds, and prints the tokens used.

You need your own Anthropic account. Set the key yourself in your terminal; never put it in the code or the repository. Each run is billed.

```powershell
npm run ask -w @aquaflow/mcp -- "Which pond needs me today, and why?"
```

This script compiles but has **not been run against the API** here.

### Step 6: measure before you trust it

Write 30 to 50 real questions with the correct answer taken from the dashboard, including ones that cannot be answered ("what will the price be next month?"). Score each run for: right figure, said "estimate" when it was, refused to guess, answered in the right language, tokens used. Change the prompt or a tool description only if the score improves. Have a native speaker score the Telugu answers.

### Step 7: put "Ask my farm" in the web dashboard

1. Add a server route `app/api/ask/route.ts`, protected like the others (same-origin check, signed-in session).
2. In it, load **that user's** snapshot with their own token, as `/api/snapshot` does, and build the tools from it with `loadFarm`.
3. Offer money tools only to users with `money.view` (G-40). The API already leaves money out of the feed for others.
4. Keep the Anthropic key on the web server only.
5. Count tokens per company, set a monthly cap (AI-09), and show a clear message when AI is off.
6. Show which records the answer came from, and keep the dashboard usable without it.

Move `tools.ts` into a package first, so the web and the MCP app share it.

### Step 8: voice entry, when you get there

Record audio, send it to a speech-to-text service that handles Telugu, send the text to Claude with a strict output schema (pond, meal, quantity, oxygen), show the filled form, and save only when the worker taps save. Offline, the normal form stays.

## 5. Real farm data: do not skip

The sample server has no sign-in. Before any tool reads real data:

| Risk | Control |
|---|---|
| One company sees another's data | tools run with the user's own token through the API; never a database connection |
| A worker sees money through the assistant | same permission checks as the screens |
| The assistant changes records | read-only tools; any future write tool needs a confirmation screen and the normal sync operation |
| Text in a note tells the model what to do | treat tool results as data; no tool that sends or deletes |
| Farm data sent to a model provider | tell the owner, get consent, check the provider's retention terms, legal review (G-41) |
| Cost runs away | per-company caps, round limit, usage log |
| Wrong medical advice | "Screening only. Confirm with a technician or lab test." (AI-07) |

A remote MCP server for customers also needs HTTPS, standard sign-in (MCP uses OAuth) and rate limits. It comes after deployment (audit finding H6), which is not built.

## 6. MCP the other way round: tools for your developers

You can also connect existing MCP servers to your coding assistant to help build AquaFlow, for example for your code host, browser testing or design files. Give them the least access that works, and do not point one at a production database.

## 7. Suggested plan

| When | Do | Done when |
|---|---|---|
| This week | steps 1 to 4 | you can ask the sample farm three questions and check them |
| Next | steps 5 and 6 | 30 questions scored, cost per question known |
| After deployment and a decision on AI (ADR-014) | step 7 for one pilot owner | owner consent, caps, scores acceptable |
| After pilot data exists | voice, then photos | measured accuracy, adviser sign-off |
