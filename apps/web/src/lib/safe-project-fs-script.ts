export const SAFE_PROJECT_FS_SCRIPT = String.raw\`const fs = require("node:fs");
const c = fs.constants;
const [root, operation, relativePath, dataPath, maxBytesRaw] = process.argv.slice(2);
const parts = relativePath === "." ? [] : relativePath.split("/");
if (parts.some((part) => !part || part === "." || part === ".." || part.includes("\\\\0"))) process.exit(20);
const maxBytes = Number(maxBytesRaw || 1048576);
const ignored = new Set([".git", "node_modules"]);
let rootFd;
let currentFd;
try {
  rootFd = fs.openSync(root, c.O_RDONLY | c.O_DIRECTORY | c.O_NOFOLLOW);
  currentFd = rootFd;
  const directoryParts = operation === "list" || operation === "walk" ? parts : parts.slice(0, -1);
  for (const part of directoryParts) {
    const nextPath = "/proc/self/fd/" + currentFd + "/" + part;
    let nextFd;
    try {
      nextFd = fs.openSync(nextPath, c.O_RDONLY | c.O_DIRECTORY | c.O_NOFOLLOW);
    } catch (error) {
      if ((operation !== "write" && operation !== "create") || error.code !== "ENOENT") throw error;
      fs.mkdirSync(nextPath, { mode: 0o700 });
      nextFd = fs.openSync(nextPath, c.O_RDONLY | c.O_DIRECTORY | c.O_NOFOLLOW);
    }
    if (currentFd !== rootFd) fs.closeSync(currentFd);
    currentFd = nextFd;
  }

  if (operation === "list") {
    const entries = fs.readdirSync("/proc/self/fd/" + currentFd, { withFileTypes: true })
      .filter((entry) => !ignored.has(entry.name))
      .map((entry) => ({
        name: entry.name,
        type: entry.isDirectory() ? "directory" : entry.isFile() ? "file" : "other"
      }));
    process.stdout.write(JSON.stringify(entries));
  } else if (operation === "walk") {
    const files = [];
    function walk(directoryFd, prefix, depth) {
      if (depth > 6 || files.length >= 1000) return;
      for (const entry of fs.readdirSync("/proc/self/fd/" + directoryFd, { withFileTypes: true })) {
        if (ignored.has(entry.name)) continue;
        const relative = prefix ? prefix + "/" + entry.name : entry.name;
        if (entry.isFile()) {
          files.push(relative);
        } else if (entry.isDirectory()) {
          let childFd;
          try {
            childFd = fs.openSync("/proc/self/fd/" + directoryFd + "/" + entry.name, c.O_RDONLY | c.O_DIRECTORY | c.O_NOFOLLOW);
            walk(childFd, relative, depth + 1);
          } catch {
            // Ignore entries that disappear or become unsafe while listing.
          } finally {
            if (childFd !== undefined) fs.closeSync(childFd);
          }
        }
        if (files.length >= 1000) break;
      }
    }
    walk(currentFd, "", 0);
    process.stdout.write(JSON.stringify(files));
  } else {
    const target = "/proc/self/fd/" + currentFd + "/" + parts[parts.length - 1];
    if (operation === "read") {
      const fd = fs.openSync(target, c.O_RDONLY | c.O_NOFOLLOW);
      try {
        const stat = fs.fstatSync(fd);
        if (!stat.isFile() || stat.size > maxBytes) process.exit(21);
        process.stdout.write(fs.readFileSync(fd).toString("base64"));
      } finally { fs.closeSync(fd); }
    } else if (operation === "write" || operation === "create") {
      const data = fs.readFileSync(dataPath);
      if (data.length > maxBytes) process.exit(22);
      const flags = c.O_WRONLY | c.O_CREAT | c.O_NOFOLLOW |
        (operation === "create" ? c.O_EXCL : c.O_TRUNC);
      const fd = fs.openSync(target, flags, 0o600);
      try {
        const stat = fs.fstatSync(fd);
        if (!stat.isFile()) process.exit(23);
        fs.writeFileSync(fd, data);
      } finally { fs.closeSync(fd); }
      process.stdout.write("OK");
    } else if (operation === "delete") {
      const fd = fs.openSync(target, c.O_RDONLY | c.O_NOFOLLOW);
      try { if (!fs.fstatSync(fd).isFile()) process.exit(24); }
      finally { fs.closeSync(fd); }
      fs.unlinkSync(target);
      process.stdout.write("OK");
    } else {
      process.exit(25);
    }
  }
} catch (error) {
  process.stderr.write(String(error && error.code || "SAFE_FS_ERROR"));
  process.exitCode = 1;
} finally {
  if (currentFd !== undefined && currentFd !== rootFd) fs.closeSync(currentFd);
  if (rootFd !== undefined) fs.closeSync(rootFd);
}
\`;
