#!/usr/bin/env node
/**
 * Local no-Docker development launcher for open-astra.
 * Starts a local persistent MongoDB replica set (`mongod`), a local disk-backed
 * S3-compatible HTTP server, and a local SMTP logger, then launches Turborepo dev.
 */
import { createHash, randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const LOCAL_DIR = path.join(ROOT, ".local");
const MONGO_DIR = path.join(LOCAL_DIR, "mongodb");
const S3_DIR = path.join(LOCAL_DIR, "s3");
const S3_META_DIR = path.join(S3_DIR, ".meta");
const MAIL_DIR = path.join(LOCAL_DIR, "mail");

const mongoPortFromUri = process.env.OPEN_ASTRA_MONGODB_URI?.match(/:(\d+)/)?.[1];
const MONGO_PORT = Number(process.env.OPEN_ASTRA_MONGODB_PORT || mongoPortFromUri || 20005);
const S3_PORT = Number(process.env.OPEN_ASTRA_S3_PORT || 9000);
const MAIL_PORT = Number(process.env.OPEN_ASTRA_MAIL_PORT || 8026);
const DEFAULT_BUCKETS = [
  process.env.OPEN_ASTRA_S3_DEFAULT_BUCKET || "dpp",
  process.env.OPEN_ASTRA_S3_PROFILE_PICTURE_BUCKET || "profile-pictures",
];

fs.mkdirSync(MONGO_DIR, { recursive: true });
fs.mkdirSync(S3_DIR, { recursive: true });
fs.mkdirSync(S3_META_DIR, { recursive: true });
fs.mkdirSync(MAIL_DIR, { recursive: true });
for (const bucket of DEFAULT_BUCKETS) {
  fs.mkdirSync(path.join(S3_DIR, bucket), { recursive: true });
}

function isPortOpen(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function waitForPort(port, label, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isPortOpen(port)) {
      return;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${label} on 127.0.0.1:${port}`);
}

function resolveBin(name, fallbacks = []) {
  const which = spawnSync("which", [name], { encoding: "utf-8" });
  if (which.status === 0 && which.stdout.trim()) {
    return which.stdout.trim();
  }
  for (const candidate of fallbacks) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Required binary "${name}" was not found on PATH.`);
}

function runMongosh(evalJs) {
  const mongosh = resolveBin("mongosh", ["/opt/homebrew/bin/mongosh", "/usr/local/bin/mongosh"]);
  return spawnSync(
    mongosh,
    ["--host", "127.0.0.1", "--port", String(MONGO_PORT), "--quiet", "--eval", evalJs],
    { encoding: "utf-8" },
  );
}

async function ensureLocalMongo() {
  let mongoChild = null;
  const alreadyRunning = await isPortOpen(MONGO_PORT);
  if (!alreadyRunning) {
    const mongod = resolveBin("mongod", [
      "/opt/homebrew/opt/mongodb-community@7.0/bin/mongod",
      "/opt/homebrew/bin/mongod",
      "/usr/local/bin/mongod",
    ]);
    console.log(`[local-dev] Starting MongoDB replica set on 127.0.0.1:${MONGO_PORT}...`);
    mongoChild = spawn(
      mongod,
      [
        "--replSet",
        "rs0",
        "--bind_ip",
        "127.0.0.1",
        "--port",
        String(MONGO_PORT),
        "--dbpath",
        MONGO_DIR,
        "--logpath",
        path.join(MONGO_DIR, "mongod.log"),
      ],
      { stdio: "ignore" },
    );
    mongoChild.once("exit", (code) => {
      if (code !== null && code !== 0) {
        console.error(`[local-dev] mongod exited unexpectedly with code ${code}. Check ${path.join(MONGO_DIR, "mongod.log")}`);
      }
    });
    await waitForPort(MONGO_PORT, "MongoDB");
  } else {
    console.log(`[local-dev] Reusing MongoDB already listening on 127.0.0.1:${MONGO_PORT}`);
  }

  // Ensure replica set rs0 is initialized and writable primary
  const statusRes = runMongosh("try { rs.status().ok } catch (e) { 0 }");
  if (!statusRes.stdout.includes("1")) {
    console.log("[local-dev] Initializing MongoDB replica set rs0...");
    const initRes = runMongosh(
      `rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:${MONGO_PORT}" }] })`,
    );
    if (initRes.status !== 0) {
      throw new Error(`Failed to initialize replica set: ${initRes.stderr || initRes.stdout}`);
    }
  }

  const start = Date.now();
  while (Date.now() - start < 15000) {
    const hello = runMongosh("db.runCommand({ hello: 1 }).isWritablePrimary");
    if (hello.stdout.trim().endsWith("true")) {
      console.log("[local-dev] MongoDB replica set rs0 is ready");
      return mongoChild;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Timed out waiting for MongoDB replica set rs0 to become primary");
}

function safeS3Path(baseDir, bucket, key = "") {
  const bucketDir = path.resolve(baseDir, bucket);
  if (!bucketDir.startsWith(baseDir + path.sep) && bucketDir !== baseDir) {
    return null;
  }
  if (!key) return bucketDir;
  const fullPath = path.resolve(bucketDir, key);
  if (!fullPath.startsWith(bucketDir + path.sep)) {
    return null;
  }
  return fullPath;
}

async function startLocalS3Server() {
  if (await isPortOpen(S3_PORT)) {
    console.log(`[local-dev] Reusing S3 server already listening on 127.0.0.1:${S3_PORT}`);
    return null;
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || "/", `http://127.0.0.1:${S3_PORT}`);
    const segments = url.pathname.replace(/^\/+/, "").split("/").filter(Boolean).map(decodeURIComponent);
    const bucket = segments[0];
    const key = segments.slice(1).join("/");

    if (!bucket) {
      res.writeHead(200, { "Content-Type": "application/xml" });
      res.end('<?xml version="1.0" encoding="UTF-8"?><ListAllMyBucketsResult/>');
      return;
    }

    const bucketPath = safeS3Path(S3_DIR, bucket);
    if (!bucketPath) {
      res.writeHead(400).end("Invalid bucket");
      return;
    }

    if (!key) {
      if (req.method === "PUT") {
        fs.mkdirSync(bucketPath, { recursive: true });
        res.writeHead(200).end();
        return;
      }
      if (!fs.existsSync(bucketPath)) {
        res.writeHead(404, { "Content-Type": "application/xml" });
        res.end("<Error><Code>NoSuchBucket</Code></Error>");
        return;
      }
      if (req.method === "HEAD") {
        res.writeHead(200).end();
        return;
      }
      res.writeHead(200, { "Content-Type": "application/xml" });
      res.end(`<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><Name>${bucket}</Name></ListBucketResult>`);
      return;
    }

    const filePath = safeS3Path(S3_DIR, bucket, key);
    const metaPath = safeS3Path(S3_META_DIR, bucket, `${key}.json`);
    if (!filePath || !metaPath) {
      res.writeHead(400).end("Invalid object key");
      return;
    }

    if (req.method === "PUT") {
      const chunks = [];
      req.on("data", (chunk) => chunks.push(chunk));
      req.on("end", () => {
        const body = Buffer.concat(chunks);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.mkdirSync(path.dirname(metaPath), { recursive: true });
        fs.writeFileSync(filePath, body);
        const etag = createHash("md5").update(body).digest("hex");
        const versionId = randomUUID();
        const contentType = req.headers["content-type"] || "application/octet-stream";
        fs.writeFileSync(metaPath, JSON.stringify({ contentType, etag, versionId }));
        res.writeHead(200, {
          ETag: `"${etag}"`,
          "x-amz-version-id": versionId,
        });
        res.end();
      });
      return;
    }

    if (req.method === "GET" || req.method === "HEAD") {
      if (!fs.existsSync(filePath)) {
        res.writeHead(404, { "Content-Type": "application/xml" });
        res.end("<Error><Code>NoSuchKey</Code></Error>");
        return;
      }
      const stat = fs.statSync(filePath);
      let meta = { contentType: "application/octet-stream", etag: "" };
      if (fs.existsSync(metaPath)) {
        meta = JSON.parse(fs.readFileSync(metaPath, "utf-8"));
      }
      res.writeHead(200, {
        "Content-Type": meta.contentType,
        "Content-Length": stat.size,
        ...(meta.etag ? { ETag: `"${meta.etag}"` } : {}),
      });
      if (req.method === "HEAD") {
        res.end();
      } else {
        fs.createReadStream(filePath).pipe(res);
      }
      return;
    }

    if (req.method === "DELETE") {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);
      res.writeHead(204).end();
      return;
    }

    res.writeHead(405).end();
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(S3_PORT, "127.0.0.1", resolve);
  });
  console.log(`[local-dev] Local S3 storage listening on http://127.0.0.1:${S3_PORT} (files in .local/s3)`);
  return server;
}

async function startLocalSmtpServer() {
  if (await isPortOpen(MAIL_PORT)) {
    console.log(`[local-dev] Reusing SMTP server already listening on 127.0.0.1:${MAIL_PORT}`);
    return null;
  }

  const server = net.createServer((socket) => {
    socket.write("220 open-astra-local-smtp ESMTP\r\n");
    let buffer = "";
    let inData = false;
    let dataLines = [];
    let authWaiting = false;
    let authLoginStep = 0;
    let toAddrs = [];

    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf-8");
      while (buffer.includes("\n")) {
        const idx = buffer.indexOf("\n");
        const rawLine = buffer.slice(0, idx).replace(/\r$/, "");
        buffer = buffer.slice(idx + 1);

        if (inData) {
          if (rawLine === ".") {
            inData = false;
            const rawEmail = dataLines.join("\n");
            dataLines = [];
            const subjectMatch = rawEmail.match(/^Subject:\s*(.+)$/im);
            const subject = subjectMatch ? subjectMatch[1].trim() : "(no subject)";
            const urls = [...new Set(rawEmail.match(/https?:\/\/localhost[^\s"'<>]+/g) || [])];
            const mailFile = path.join(MAIL_DIR, `${Date.now()}-${randomUUID().slice(0, 8)}.eml`);
            fs.writeFileSync(mailFile, rawEmail);
            console.log(`\n[local-mail] To: ${toAddrs.join(", ") || "unknown"} | Subject: ${subject}`);
            if (urls.length > 0) {
              console.log(`[local-mail] Links: ${urls.join(" | ")}`);
            }
            console.log(`[local-mail] Saved: ${path.relative(ROOT, mailFile)}\n`);
            socket.write("250 2.0.0 Ok: queued locally\r\n");
          } else {
            dataLines.push(rawLine.startsWith("..") ? rawLine.slice(1) : rawLine);
          }
          continue;
        }

        if (authWaiting) {
          authWaiting = false;
          socket.write("235 2.7.0 Authentication successful\r\n");
          continue;
        }
        if (authLoginStep === 1) {
          authLoginStep = 2;
          socket.write("334 UGFzc3dvcmQ6\r\n");
          continue;
        }
        if (authLoginStep === 2) {
          authLoginStep = 0;
          socket.write("235 2.7.0 Authentication successful\r\n");
          continue;
        }

        const upper = rawLine.toUpperCase();
        if (upper.startsWith("EHLO")) {
          socket.write("250-open-astra-local-smtp\r\n250 AUTH PLAIN LOGIN\r\n");
        } else if (upper.startsWith("HELO")) {
          socket.write("250 open-astra-local-smtp\r\n");
        } else if (upper.startsWith("AUTH PLAIN")) {
          if (rawLine.trim().split(/\s+/).length >= 3) {
            socket.write("235 2.7.0 Authentication successful\r\n");
          } else {
            authWaiting = true;
            socket.write("334 \r\n");
          }
        } else if (upper.startsWith("AUTH LOGIN")) {
          authLoginStep = 1;
          socket.write("334 VXNlcm5hbWU6\r\n");
        } else if (upper.startsWith("MAIL FROM:")) {
          toAddrs = [];
          socket.write("250 2.1.0 Ok\r\n");
        } else if (upper.startsWith("RCPT TO:")) {
          toAddrs.push(rawLine.slice(8).trim());
          socket.write("250 2.1.5 Ok\r\n");
        } else if (upper === "DATA") {
          inData = true;
          dataLines = [];
          socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
        } else if (upper === "RSET" || upper === "NOOP") {
          socket.write("250 2.0.0 Ok\r\n");
        } else if (upper === "QUIT") {
          socket.write("221 2.0.0 Bye\r\n");
          socket.end();
        } else {
          socket.write("250 2.0.0 Ok\r\n");
        }
      }
    });
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(MAIL_PORT, "127.0.0.1", resolve);
  });
  console.log(`[local-dev] Local SMTP mail sink listening on 127.0.0.1:${MAIL_PORT} (emails logged + saved to .local/mail)`);
  return server;
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, ".env.dev"))) {
    throw new Error(".env.dev is missing in the project root.");
  }

  const mongoChild = await ensureLocalMongo();
  const s3Server = await startLocalS3Server();
  const smtpServer = await startLocalSmtpServer();

  const turboBin = path.join(ROOT, "node_modules", ".bin", "turbo");
  const extraTurboArgs = process.argv.slice(2);
  const turboArgs = ["dev", "--ui=stream", "--env-mode=loose", ...extraTurboArgs];
  const appChild = spawn(turboBin, turboArgs, {
    cwd: ROOT,
    stdio: "inherit",
    env: process.env,
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (appChild.exitCode === null) appChild.kill(signal);
    if (s3Server) s3Server.close();
    if (smtpServer) smtpServer.close();
    if (mongoChild && mongoChild.exitCode === null) mongoChild.kill("SIGTERM");
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  appChild.on("exit", (code) => {
    shutdown("SIGTERM");
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error("[local-dev] Startup failed:", err);
  process.exit(1);
});
