import { recover } from "./recover.mjs";
import http from "node:http";
import { spawn } from "node:child_process";
import fs from "node:fs";
import { validate } from "./model.mjs";

const files = new Map(
  [
    "app.mjs",
    "keys.js",
    "evidence.mjs",
    "report.mjs",
    "model.mjs",
    "wallet.mjs",
    "style.css",
    "studio.css","preview.png",
    "accord.wasm",
    "evidence.json",
  ].map((n) => ["/" + n, n]),
);
files.set("/qr.js","node_modules/qrcode-generator/dist/qrcode.js");
files.set(
  "/sdk.js",
  "node_modules/@stellar/stellar-sdk/dist/stellar-sdk.min.js",
);
files.set(
  "/wallet.js",
  "node_modules/@stellar/varial-sdk/build/index.min.js",
);
files.set("/pdf.js", "node_modules/pdf-lib/dist/pdf-lib.min.js");
const host = "127.0.0.1:4178";
let running = false;
http
  .createServer(async (req, res) => {
    if (req.headers.host !== host) {
      res.writeHead(403);
      return res.end();
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Frame-Options", "DENY");
    if (req.method === "GET" && req.url.startsWith("/order/")) {
      res.setHeader("Content-Type", "application/json");
      try {
        return res.end(JSON.stringify(await recover(req.url.slice(7))));
      } catch (e) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ error: e.message.slice(0, 160) }));
      }
    }
    if (req.method === "GET" && files.has(req.url)) {
      res.setHeader(
        "Content-Type",
        req.url.endsWith(".png") ? "image/png" : req.url.endsWith(".css")
          ? "text/css"
          : req.url.endsWith(".wasm")
            ? "application/wasm"
            : req.url.endsWith(".json")
              ? "application/json"
              : "text/javascript",
      );
      return res.end(fs.readFileSync(files.get(req.url)));
    }
    if (req.method === "GET" && req.url.split("?")[0] === "/") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.end(fs.readFileSync("index.html"));
    }
    if (
      req.method !== "POST" ||
      req.url !== "/run" ||
      req.headers.origin !== "http://" + host ||
      req.headers["x-accord"] !== "testnet"
    ) {
      res.writeHead(404);
      return res.end();
    }
    let body = "";
    try {
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16000) throw Error();
      }
      const request=JSON.parse(body);
      if ((request.asset ?? "XLM")!=="XLM") throw Error();
      validate(request);
    } catch {
      res.writeHead(400);
      return res.end("Invalid order. Check inspection and award.");
    }
    if (running) {
      res.writeHead(409);
      return res.end("A replay is already running.");
    }
    running = true;
    res.setHeader("Content-Type", "text/plain");
    res.write("Starting a new testnet order…\n");
    const child = spawn(process.execPath, [
      ...process.execArgv,
      "testnet.mjs",
      body,
    ]);
    child.stdout.on("data", (d) => res.write(d));
    child.stderr.pipe(process.stderr);
    child.on("close", (code) => {
      running = false;
      res.end(
        code
          ? "Run failed. Check the terminal."
          : "Verified both balance checks and duplicate rejection.",
      );
    });
  })
  .listen(4178, "127.0.0.1", () => console.log("Open http://" + host));
