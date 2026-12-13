export const TERMINAL_PORT = 8787;

export const TERMINAL_SERVER_SOURCE = String.raw`const http = require("node:http");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");

const token = process.argv[2] || "";
const port = Number(process.argv[3]);
const cwd = process.argv[4] || "/vercel/sandbox";
const clients = new Set();

function frame(opcode, value) {
  const payload = Buffer.isBuffer(value) ? value : Buffer.from(String(value));
  let header;
  if (payload.length < 126) {
    header = Buffer.from([0x80 | opcode, payload.length]);
  } else if (payload.length <= 65535) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  return Buffer.concat([header, payload]);
}

function closeClient(socket, child) {
  clients.delete(socket);
  if (child && !child.killed) child.kill("SIGTERM");
  if (!socket.destroyed) socket.end();
}

const server = http.createServer((_request, response) => {
  response.writeHead(404, { "content-type": "text/plain" });
  response.end("Not found");
});

server.on("upgrade", (request, socket) => {
  const url = new URL(request.url || "/", "http://127.0.0.1");
  const supplied = url.searchParams.get("token") || "";
  const origin = request.headers.origin || "";
  const expectedOrigin = process.env.REPO_PREVIEW_ORIGIN || "";
  const key = request.headers["sec-websocket-key"];
  const valid = supplied.length === token.length &&
    crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(token));
  if (url.pathname !== "/terminal" || !expectedOrigin || origin !== expectedOrigin || !valid || typeof key !== "string" || clients.size >= 2) {
    socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }

  const accept = crypto.createHash("sha1")
    .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");
  clients.add(socket);

  const child = spawn("script", ["-qefc", "bash --noprofile --norc -i", "/dev/null"], {
    cwd,
    env: { ...process.env, TERM: "xterm-256color", COLUMNS: "120", LINES: "32" },
    stdio: ["pipe", "pipe", "pipe"],
  });
  child.on("error", () => closeClient(socket, child));
  child.stdout.on("data", (chunk) => { if (!socket.destroyed) socket.write(frame(1, chunk)); });
  child.stderr.on("data", (chunk) => { if (!socket.destroyed) socket.write(frame(1, chunk)); });
  child.on("exit", (code) => {
    if (!socket.destroyed) socket.write(frame(1, "\r\n[process exited: " + code + "]\r\n"));
    closeClient(socket, null);
  });

  let incoming = Buffer.alloc(0);
  socket.on("data", (chunk) => {
    incoming = Buffer.concat([incoming, chunk]);
    while (incoming.length >= 2) {
      const opcode = incoming[0] & 0x0f;
      const masked = (incoming[1] & 0x80) !== 0;
      let length = incoming[1] & 0x7f;
      let offset = 2;
      if (length === 126) {
        if (incoming.length < 4) return;
        length = incoming.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        if (incoming.length < 10) return;
        const extended = incoming.readBigUInt64BE(2);
        if (extended > 65536n) return closeClient(socket, child);
        length = Number(extended);
        offset = 10;
      }
      if (!masked || length > 65536) return closeClient(socket, child);
      if (incoming.length < offset + 4 + length) return;
      const mask = incoming.subarray(offset, offset + 4);
      offset += 4;
      const payload = Buffer.from(incoming.subarray(offset, offset + length));
      for (let index = 0; index < payload.length; index++) payload[index] ^= mask[index % 4];
      incoming = incoming.subarray(offset + length);
      if (opcode === 8) return closeClient(socket, child);
      if (opcode === 9) {
        if (!socket.destroyed) socket.write(frame(10, payload));
      } else if (opcode === 1 || opcode === 2) {
        if (child.stdin.writable) child.stdin.write(payload);
      }
    }
  });
  socket.on("close", () => closeClient(socket, child));
  socket.on("error", () => closeClient(socket, child));
});

server.listen(port, "0.0.0.0");
`;
