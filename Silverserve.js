import express from 'express';
import cors from 'cors';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import path from 'path';
import fs from 'fs';
import os from 'os';

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.text({ type: '*/*' }));

// Automatically find the access_token saved by mcp-remote in ~/.mcp-auth
function getCachedSwiggyToken() {
  const authDir = path.join(os.homedir(), '.mcp-auth');
  if (!fs.existsSync(authDir)) {
    throw new Error('No .mcp-auth folder found. Run: npx mcp-remote https://mcp.swiggy.com/im');
  }
  const files = fs.readdirSync(authDir, { recursive: true });
  for (const file of files) {
    if (String(file).endsWith('_tokens.json')) {
      const data = JSON.parse(fs.readFileSync(path.join(authDir, String(file)), 'utf8'));
      if (data.access_token) return data.access_token;
    }
  }
  throw new Error('Swiggy access_token not found in ~/.mcp-auth. Re-run npx mcp-remote.');
}

// Mumbai default coordinates (e.g., Vile Parle / NMIMS Mumbai)
let cachedAddressId = null;

let mcpClient = null;

async function getSwiggyClient() {
  if (mcpClient) return mcpClient;
  const token = getCachedSwiggyToken();
  const transport = new StreamableHTTPClientTransport(
    new URL('https://mcp.swiggy.com/im'),
    {
      requestInit: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    }
  );
  const client = new Client({ name: 'silverserve-middleware', version: '1.0.0' });
  await client.connect(transport);
  mcpClient = client;
  return client;
}

// Automatically fetch and cache the user's primary saved Swiggy addressId
async function getDefaultAddressId(client) {
  if (cachedAddressId) return cachedAddressId;
  const addrRes = await client.callTool({
    name: 'get_addresses',
    arguments: {},
  });

  const payload = addrRes.structuredContent || addrRes.content;
  const textStr = JSON.stringify(payload);
  const match = textStr.match(/"(?:addressId|id)"\s*:\s*"?([a-zA-Z0-9_-]+)"?/);
  if (!match) {
    throw new Error(`Could not find a saved address in Swiggy profile. Response: ${textStr}`);
  }
  cachedAddressId = match[1];
  console.log('Cached Swiggy addressId:', cachedAddressId);
  return cachedAddressId;
}

function extractProducts(toolRes) {
  let payload = toolRes?.structuredContent;
  if (!payload || Object.keys(payload).length === 0) {
    const textBlock = Array.isArray(toolRes?.content)
      ? toolRes.content.find((c) => c.type === 'text')?.text
      : null;
    if (textBlock) {
      try { payload = JSON.parse(textBlock); } catch { payload = null; }
    }
  }
  if (!payload) return [];

  // Recursively locate the array of product objects inside Swiggy's response
  const findArray = (node, depth = 0) => {
    if (depth > 5 || !node) return null;
    if (Array.isArray(node) && node.length > 0 && typeof node[0] === 'object') {
      const sample = node[0];
      if (sample.name || sample.title || sample.productName || sample.displayName || sample.variations) {
        return node;
      }
    }
    if (typeof node === 'object') {
      for (const val of Object.values(node)) {
        const found = findArray(val, depth + 1);
        if (found) return found;
      }
    }
    return null;
  };

  const rawList = findArray(payload) || [];
  return rawList.map((item, idx) => {
    const v = Array.isArray(item.variations) ? item.variations[0] : item;
   const priceObj = typeof v?.price === 'object' ? v.price : typeof item?.price === 'object' ? item.price : {};
    const rawPrice = priceObj?.offer_price ?? priceObj?.offerPrice ?? priceObj?.store_price ?? v?.offerPrice ?? (typeof v?.price === 'number' || typeof v?.price === 'string' ? v.price : null) ?? (typeof item?.price === 'number' || typeof item?.price === 'string' ? item.price : 0);
    const rawMrp = priceObj?.mrp ?? v?.mrp ?? item?.mrp ?? rawPrice;

    const cleanNum = (val) => Number(String(val ?? 0).replace(/[^\d.]/g, '')) || 0;
    const numPrice = cleanNum(rawPrice);
    const numMrp = cleanNum(rawMrp) || numPrice;

    // Convert paise to rupees if Swiggy returns 4+ digit integers ending in 00 (e.g. 5400 -> 54)
    const price = numPrice >= 1000 && Number.isInteger(numPrice) && numPrice % 100 === 0 ? numPrice / 100 : numPrice;
    const mrp = numMrp >= 1000 && Number.isInteger(numMrp) && numMrp % 100 === 0 ? numMrp / 100 : numMrp;
    // const rawPrice = v?.price?.offer_price ?? v?.offerPrice ?? v?.price ?? item?.price ?? 0;
    // const rawMrp = v?.price?.mrp ?? v?.mrp ?? item?.mrp ?? rawPrice;
    // // Convert paise to rupees if Swiggy returns integers like 2800 -> 28
    // const price = Number(rawPrice) > 1000 && Number(rawPrice) % 100 === 0 ? Number(rawPrice) / 100 : Number(rawPrice);
    // const mrp = Number(rawMrp) > 1000 && Number(rawMrp) % 100 === 0 ? Number(rawMrp) / 100 : Number(rawMrp);

    return {
      id: String(item.id ?? item.productId ?? v?.id ?? `im-${idx}`),
      name: item.displayName || item.name || item.title || item.productName || 'Instamart Item',
      brand: item.brand || '',
      weight: v?.weight || v?.quantity || item.weight || item.packSize || '1 pack',
      price: Math.round(price),
      mrp: Math.round(mrp),
      inStock: item.inStock ?? v?.inStock ?? true,
    };
  });
}

// Endpoint called by your Bolt.new frontend
app.get('/', (req, res) => {
  res.json({ status: 'OK', message: 'Updated-4 SilverServe Swiggy MCP Bridge is active', endpoint: 'POST /api/mcp/search' });
});
app.post('/api/mcp/search', async (req, res) => {
  try {
    console.log('Incoming Bolt payload:', req.headers['content-type'], req.body);

    let body = req.body;
    const rpcId = body?.id ?? 1;
    if (typeof body === 'string' && body.trim()) {
      try { body = JSON.parse(body); } catch { body = { query: body.trim() }; }
    }

    const candidate =
      body?.params?.arguments?.query ??
      body?.items ??
      body?.queries ??
      body?.query ??
      body?.item ??
      body?.text ??
      [];

    const items = (Array.isArray(candidate) ? candidate : [candidate])
      .map(v => String(v ?? '').trim())
      .filter(Boolean);

    if (items.length === 0) {
      return res.status(400).json({
        error: 'No search items provided in request body',
        debugReceivedBody: body,
      });
    }
    const client = await getSwiggyClient();
    const addressId = await getDefaultAddressId(client);

    const results = await Promise.all(
      items.map(async (query) => {
        const toolRes = await client.callTool({
          name: 'search_products',
          arguments: {
            query,
            addressId,
          },
        });
        const products = extractProducts(toolRes);
        return {
          query,
          products,
          raw: toolRes.structuredContent || toolRes.content,
        };
      })
    );

    const primaryProducts = results[0]?.products || [];

    res.json({
      jsonrpc: '2.0',
      id: rpcId,
      result: {
        products: primaryProducts,
        structuredContent: { products: primaryProducts },
        content: [{ type: 'text', text: JSON.stringify({ products: primaryProducts }) }],
      },
      source: 'LIVE_SWIGGY_MCP (mcp.swiggy.com/im)',
      timestamp: new Date().toISOString(),
      products: primaryProducts,
      results,
    });
  } catch (err) {
    mcpClient = null;
    cachedAddressId = null;
    res.status(500).json({ error: err.message });
  }
});
app.use((req, res, next) => {
  if (req.headers['access-control-request-private-network']) {
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
  }
  next();
});

app.listen(3001, () => console.log('SilverServe MCP Bridge running on http://localhost:3001'));