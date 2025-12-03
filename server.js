const http = require("http");
const fs = require("fs");
const path = require("path");
const url = require("url");

const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "public");
const dataDir = path.join(__dirname, "data");
const messagesFile = path.join(dataDir, "messages.json");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
};

function loadMessages() {
  try {
    const raw = fs.readFileSync(messagesFile, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveMessages(messages) {
  fs.writeFileSync(messagesFile, JSON.stringify(messages, null, 2), "utf8");
}

function getRandomMessage(messages) {
  if (!messages.length) {
    return "Aún no hay mensajes en el buzón, ¡gracias por estrenar la magia navideña!";
  }
  const index = Math.floor(Math.random() * messages.length);
  return messages[index];
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(JSON.stringify(payload));
}

function handleOptions(res) {
  res.writeHead(204, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
  });
  res.end();
}

function serveStatic(res, pathname) {
  const cleanedPath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const target =
    cleanedPath === "/" ? "index.html" : cleanedPath.replace(/^[/\\]/, "");
  const filePath = path.join(publicDir, target);

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Recurso no encontrado");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);

  if (req.method === "POST" && parsedUrl.pathname === "/api/messages") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
      if (body.length > 1e6) {
        sendJson(res, 413, { error: "El mensaje es demasiado grande." });
        req.connection.destroy();
      }
    });

    req.on("end", () => {
      let payload;
      try {
        payload = JSON.parse(body || "{}");
      } catch (error) {
        sendJson(res, 400, { error: "Formato JSON inválido." });
        return;
      }

      const text = (payload.text || "").trim();
      if (!text) {
        sendJson(res, 422, {
          error: "Necesitas escribir un mensaje navideño.",
        });
        return;
      }

      const messages = loadMessages();
      const responseMessage = getRandomMessage(messages);
      messages.push(text);

      try {
        saveMessages(messages);
        sendJson(res, 200, {
          message: responseMessage,
          poolSize: messages.length,
        });
      } catch (error) {
        sendJson(res, 500, {
          error: "No pudimos guardar tu mensaje, intenta de nuevo.",
        });
      }
    });

    return;
  }

  if (req.method === "OPTIONS" && parsedUrl.pathname === "/api/messages") {
    handleOptions(res);
    return;
  }

  if (req.method === "GET" && parsedUrl.pathname === "/api/messages/count") {
    const messages = loadMessages();
    sendJson(res, 200, { total: messages.length });
    return;
  }

  serveStatic(res, parsedUrl.pathname);
});

server.listen(PORT, () => {
  console.log(`🎄 Servidor navideño listo en http://localhost:${PORT}`);
});
