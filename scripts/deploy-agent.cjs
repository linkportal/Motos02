#!/usr/bin/env node
"use strict";

/**
 * Agente local de deploy do Motos02.
 *
 * Roda apenas nesta máquina (bind em 127.0.0.1) e publica o projeto no GitHub:
 *   git add -A -> git commit -> git push origin <branch>
 *
 * Como subir:
 *   npm run deploy:agent
 * ou, junto com o site (PM2):
 *   pm2 start ecosystem.config.cjs
 *
 * Segurança:
 * - Escuta só em 127.0.0.1 (não aceita conexões de outras máquinas).
 * - Aceita POST /deploy de páginas locais (localhost/127.0.0.1) ou com o token
 *   gravado em .deploy-token no header "x-deploy-token".
 * - Requisições de sites externos (Origin diferente) são recusadas.
 */

const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const HOST = process.env.DEPLOY_HOST || "127.0.0.1";
const PORT = Number(process.env.DEPLOY_PORT || 3060);
const VERSION = "1.0.0";
const TOKEN_FILE = path.join(ROOT, ".deploy-token");
const MAX_OUTPUT = 6000;
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

/* ------------------------------------------------------------------ */
/* Token                                                               */
/* ------------------------------------------------------------------ */

function loadToken() {
  try {
    const existing = fs.readFileSync(TOKEN_FILE, "utf8").trim();
    if (existing) return existing;
  } catch {
    /* arquivo ainda não existe */
  }
  const token = crypto.randomBytes(24).toString("hex");
  try {
    fs.writeFileSync(TOKEN_FILE, token, { mode: 0o600 });
  } catch (err) {
    log(`não foi possível gravar ${TOKEN_FILE}: ${err.message}`);
  }
  return token;
}

const TOKEN = loadToken();

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isLocalOrigin(origin) {
  return !!origin && LOCAL_ORIGIN.test(origin);
}

function authorize(req) {
  const origin = req.headers.origin || "";
  const tokenOk =
    !!req.headers["x-deploy-token"] && safeEqual(req.headers["x-deploy-token"], TOKEN);
  const clientOk = req.headers["x-deploy-client"] === "motos02-painel";

  // Sem Origin: chamadas de scripts/curl, liberadas somente com o token.
  if (!origin) return tokenOk;

  // Navegador na própria máquina pode chamar o agente diretamente.
  if (isLocalOrigin(origin)) return true;

  // Via proxy do Vite (localhost, IP da rede ou domínio): o proxy injeta o
  // token e o painel envia o header x-deploy-client.
  return tokenOk && clientOk;
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function log(message) {
  const stamp = new Date().toISOString();
  console.log(`[deploy-agent ${stamp}] ${message}`);
}

function tail(text, limit = MAX_OUTPUT) {
  const value = String(text || "").replace(/[ \t\r\n]+$/, "");
  if (value.length <= limit) return value;
  return `…${value.slice(value.length - limit)}`;
}

function run(command, args, timeout = 120000) {
  return new Promise((resolve) => {
    execFile(
      command,
      args,
      {
        cwd: ROOT,
        timeout,
        windowsHide: true,
        maxBuffer: 8 * 1024 * 1024,
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      },
      (error, stdout, stderr) => {
        const output = [stdout, stderr].filter(Boolean).join("\n");
        resolve({
          ok: !error,
          code: error ? (typeof error.code === "number" ? error.code : 1) : 0,
          output: tail(output),
          command: [command, ...args].join(" "),
        });
      },
    );
  });
}

function git(args, timeout) {
  return run("git", args, timeout);
}

function toHttpUrl(remote) {
  if (!remote) return "";
  let url = remote.trim();
  if (url.startsWith("git@")) {
    // git@github.com:user/repo.git -> https://github.com/user/repo
    url = url.replace(/^git@([^:]+):/, "https://$1/");
  }
  return url.replace(/\.git$/, "");
}

function parsePorcelain(stdout) {
  return String(stdout || "")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const code = line.slice(0, 2).trim() || "?";
      const rest = line.slice(3);
      const arrow = rest.lastIndexOf(" -> ");
      const file = arrow >= 0 ? rest.slice(arrow + 4) : rest;
      return { status: code, path: file };
    });
}

function parseCommit(stdout) {
  const parts = String(stdout || "").trim().split("\x1f");
  if (parts.length < 5) return null;
  return {
    hash: parts[0],
    short: parts[1],
    subject: parts[2],
    author: parts[3],
    date: parts[4],
  };
}

/* ------------------------------------------------------------------ */
/* Git: status                                                         */
/* ------------------------------------------------------------------ */

const COMMIT_FORMAT = "%H%x1f%h%x1f%s%x1f%an%x1f%cI";

async function getStatus(withFetch) {
  if (withFetch) {
    await git(["fetch", "--quiet", "origin"], 30000);
  }

  const [branchRes, remoteRes, statusRes, logRes, countRes] = await Promise.all([
    git(["rev-parse", "--abbrev-ref", "HEAD"]),
    git(["remote", "get-url", "origin"]),
    git(["status", "--porcelain=v1"]),
    git(["log", "-1", `--format=${COMMIT_FORMAT}`]),
    git(["rev-list", "--left-right", "--count", "origin/main...HEAD"]),
  ]);

  const changes = parsePorcelain(statusRes.output);
  let ahead = 0;
  let behind = 0;
  if (countRes.ok) {
    const [left, right] = countRes.output.trim().split(/\s+/).map(Number);
    behind = Number.isFinite(left) ? left : 0;
    ahead = Number.isFinite(right) ? right : 0;
  }

  const remote = remoteRes.ok ? remoteRes.output.trim().split(/\r?\n/)[0] : "";

  return {
    ok: true,
    agent: { name: "motos02-deploy-agent", version: VERSION, port: PORT },
    root: ROOT,
    branch: branchRes.ok ? branchRes.output.trim() : "",
    remote,
    remoteUrl: toHttpUrl(remote),
    lastCommit: logRes.ok ? parseCommit(logRes.output) : null,
    changes,
    dirty: changes.length > 0,
    ahead,
    behind,
    checkedAt: new Date().toISOString(),
    lastDeploy: lastDeploy,
  };
}

/* ------------------------------------------------------------------ */
/* Git: deploy                                                         */
/* ------------------------------------------------------------------ */

let deploying = false;
let lastDeploy = null;

function cleanMessage(raw) {
  const fallback = `Deploy pelo painel - ${new Date().toISOString().slice(0, 19).replace("T", " ")}`;
  const text = String(raw || "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 200);
  return text || fallback;
}

async function deploy(rawMessage) {
  const message = cleanMessage(rawMessage);
  const steps = [];
  const startedAt = new Date().toISOString();

  const record = (label, result, okOverride) => {
    steps.push({
      label,
      command: result.command,
      ok: typeof okOverride === "boolean" ? okOverride : result.ok,
      output: result.output || (result.ok ? "ok" : "falhou"),
    });
  };

  // 1) Seleciona tudo o que não está no .gitignore (.env, node_modules, _Bak, out…)
  const add = await git(["add", "-A"]);
  record("Selecionando alterações (git add -A)", add);
  if (!add.ok) return finishDeploy(startedAt, steps, false, "Falha ao preparar os arquivos.");

  // 2) Existe algo selecionado para commit?
  const staged = await git(["diff", "--cached", "--quiet"]);
  const hasStaged = staged.code === 1;
  if (hasStaged) {
    const commit = await git(["commit", "-m", message]);
    record(`Criando commit: "${message}"`, commit);
    if (!commit.ok) return finishDeploy(startedAt, steps, false, "Falha ao criar o commit.");
  } else {
    steps.push({
      label: "Criando commit",
      command: "git diff --cached --quiet",
      ok: true,
      output: "Nenhuma alteração nova para commitar.",
    });
  }

  // 3) Envia para o GitHub
  const push = await git(["push", "origin", "HEAD"], 240000);
  record("Enviando para o GitHub (git push origin HEAD)", push);
  if (!push.ok) return finishDeploy(startedAt, steps, false, "Falha ao enviar para o GitHub.");

  // 4) Lê o commit final e sincroniza a referência local do remoto
  await git(["fetch", "--quiet", "origin"], 60000);
  const log = await git(["log", "-1", `--format=${COMMIT_FORMAT}`]);
  const commit = log.ok ? parseCommit(log.output) : null;

  const summary = hasStaged
    ? `Publicado no GitHub: ${commit ? commit.short + " " + commit.subject : message}`
    : "Tudo já estava sincronizado com o GitHub (nenhuma alteração nova).";

  return finishDeploy(startedAt, steps, true, summary, commit);
}

function finishDeploy(startedAt, steps, ok, summary, commit = null) {
  lastDeploy = {
    ok,
    summary,
    commit,
    startedAt,
    finishedAt: new Date().toISOString(),
  };
  log(ok ? `OK - ${summary}` : `ERRO - ${summary}`);
  return { ...lastDeploy, steps };
}

/* ------------------------------------------------------------------ */
/* HTTP                                                                */
/* ------------------------------------------------------------------ */

function corsHeaders(origin) {
  if (!isLocalOrigin(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Deploy-Token",
    "Access-Control-Allow-Private-Network": "true",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}

function send(res, statusCode, payload, origin) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
    ...corsHeaders(origin),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) {
        reject(new Error("Corpo da requisição muito grande."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  let url;
  try {
    url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  } catch {
    return send(res, 400, { ok: false, error: "URL inválida." }, origin);
  }

  if (req.method === "OPTIONS") {
    if (!isLocalOrigin(origin)) {
      return send(res, 403, { ok: false, error: "Origem não permitida." }, origin);
    }
    res.writeHead(204, corsHeaders(origin));
    return res.end();
  }

  log(`${req.method} ${url.pathname}${url.search}${origin ? ` (origem ${origin})` : ""}`);

  try {
    if (req.method === "GET" && url.pathname === "/health") {
      return send(
        res,
        200,
        { ok: true, agent: "motos02-deploy-agent", version: VERSION, port: PORT, pid: process.pid },
        origin,
      );
    }

    if (req.method === "GET" && url.pathname === "/status") {
      const status = await getStatus(url.searchParams.get("fetch") === "1");
      return send(res, 200, status, origin);
    }

    if (req.method === "POST" && url.pathname === "/deploy") {
      if (!authorize(req)) {
        return send(
          res,
          401,
          {
            ok: false,
            error:
              "Não autorizado. Abra o painel por http://localhost:3050 ou envie o header x-deploy-token com o conteúdo de .deploy-token.",
          },
          origin,
        );
      }
      if (deploying) {
        return send(res, 409, { ok: false, error: "Já existe um deploy em andamento." }, origin);
      }

      let message = "";
      try {
        const raw = await readBody(req);
        if (raw) message = String(JSON.parse(raw).message || "");
      } catch {
        /* corpo opcional: segue com a mensagem padrão */
      }

      deploying = true;
      try {
        const result = await deploy(message);
        return send(res, 200, result, origin);
      } finally {
        deploying = false;
      }
    }

    return send(res, 404, { ok: false, error: "Rota não encontrada." }, origin);
  } catch (err) {
    log(`erro inesperado: ${err && err.stack ? err.stack : err}`);
    return send(res, 500, { ok: false, error: String((err && err.message) || err) }, origin);
  }
});

server.listen(PORT, HOST, () => {
  log(`agente online em http://${HOST}:${PORT} (projeto: ${ROOT})`);
  log(`token em ${TOKEN_FILE}`);
});

server.on("error", (err) => {
  log(`falha ao iniciar: ${err.message}`);
  process.exitCode = 1;
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    log(`recebido ${signal}, encerrando agente.`);
    server.close(() => process.exit(0));
  });
}
