/**
 * MCP server over standard input and output, for Claude Code, Claude Desktop or any MCP client.
 * It serves the sample farm only. See docs/03-senior/ai-and-mcp-guide.md before pointing it at real data.
 *
 * Standard output carries the protocol, so log only with console.error.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { Farm, sampleFarm, TOOLS } from './tools';

export function createServer(load: () => Farm = sampleFarm) {
  const server = new McpServer({ name: 'aquaflow-sample', version: '0.1.0' });
  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.input,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      // Each tool's input type is checked where it is declared; here they are one list.
      async (input: unknown) => ({
        content: [{ type: 'text' as const, text: JSON.stringify(tool.run(load(), input as never), null, 1) }],
      }),
    );
  }
  return server;
}

if (require.main === module) {
  createServer()
    .connect(new StdioServerTransport())
    .then(() => console.error('AquaFlow sample MCP server ready'))
    .catch((error: Error) => {
      console.error(`MCP server failed: ${error.message}`);
      process.exit(1);
    });
}
