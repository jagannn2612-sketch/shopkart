const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const DRESSES_FILE = path.join(DATA_DIR, "dresses.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function ensureOrdersFile() {
  if (!fs.existsSync(ORDERS_FILE)) {
    fs.writeFileSync(ORDERS_FILE, "[]", "utf8");
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(reqPath, res) {
  const safePath = path.normalize(reqPath === "/" ? "/index.html" : reqPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === "ENOENT") {
        // Fallback to index.html for SPA routes
        fs.readFile(path.join(PUBLIC_DIR, "index.html"), (indexErr, indexContent) => {
          if (indexErr) {
            res.writeHead(404);
            res.end("Not found");
            return;
          }
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(indexContent);
        });
        return;
      }
      res.writeHead(500);
      res.end("Internal Server Error");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
}

ensureOrdersFile();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // API: List dresses with optional filtering
  if (req.method === "GET" && pathname === "/api/dresses") {
    try {
      let dresses = readJson(DRESSES_FILE);
      const category = url.searchParams.get("category");
      const search = url.searchParams.get("search");
      const maxPrice = url.searchParams.get("maxPrice");

      if (category && category !== "All") {
        dresses = dresses.filter((d) => d.category.toLowerCase() === category.toLowerCase());
      }
      if (search) {
        const q = search.toLowerCase();
        dresses = dresses.filter(
          (d) =>
            d.name.toLowerCase().includes(q) ||
            d.category.toLowerCase().includes(q) ||
            d.fabric.toLowerCase().includes(q)
        );
      }
      if (maxPrice) {
        dresses = dresses.filter((d) => d.price <= Number(maxPrice));
      }
      sendJson(res, 200, dresses);
    } catch (err) {
      sendJson(res, 500, { error: "Failed to load dresses" });
    }
    return;
  }

  // API: Place an order
  if (req.method === "POST" && pathname === "/api/orders") {
    try {
      const data = await parseBody(req);
      if (!data.customer || !data.items || !Array.isArray(data.items) || data.items.length === 0) {
        sendJson(res, 400, { error: "Order must include customer details and at least one item." });
        return;
      }

      const orders = readJson(ORDERS_FILE);
      const order = {
        id: `SK-${Date.now().toString().slice(-6)}`,
        createdAt: new Date().toISOString(),
        customer: {
          name: String(data.customer.name || "").trim(),
          email: String(data.customer.email || "").trim(),
          address: String(data.customer.address || "").trim(),
        },
        items: data.items,
        total: Number(data.total || 0),
        status: "Confirmed",
      };
      orders.unshift(order);
      fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), "utf8");
      sendJson(res, 201, order);
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }

  // API: List orders
  if (req.method === "GET" && pathname === "/api/orders") {
    try {
      sendJson(res, 200, readJson(ORDERS_FILE));
    } catch (err) {
      sendJson(res, 500, { error: "Failed to load orders" });
    }
    return;
  }

  serveStatic(pathname, res);
});

server.listen(PORT, () => {
  console.log(`ShopKart dress store running at http://localhost:${PORT}`);
});
