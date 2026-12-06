import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import http from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import AutoImport from "unplugin-auto-import/vite";
// import { readdyJsxRuntimeProxyPlugin } from "./vite.jsx-runtime-proxy";

const base = process.env.BASE_PATH || "/";
const isPreview = process.env.IS_PREVIEW ? true : false;
const DEPLOY_AGENT_TARGET = "http://127.0.0.1:3060";

/**
 * Token do agente local de deploy (scripts/deploy-agent.cjs).
 * Fica só no servidor: o middleware injeta no repasse, nunca no navegador.
 */
function readDeployToken(): string {
  try {
    return readFileSync(resolve(__dirname, ".deploy-token"), "utf8").trim();
  } catch {
    return "";
  }
}

/**
 * Só injeta o token quando a requisição parte de uma página do próprio site
 * (Origin === Host). Outro site não consegue usar o repasse para publicar.
 */
function requestHostIsOrigin(originHeader: unknown, hostHeader: unknown): boolean {
  if (!originHeader || !hostHeader) return false;
  try {
    return new URL(String(originHeader)).host === String(hostHeader);
  } catch {
    return false;
  }
}

/**
 * A requisição partiu de uma página do próprio site?
 *
 * POSTs e fetches same-origin mandam `Origin`; navegações e downloads por link
 * mandam apenas `Referer`. Em ambos os casos o host precisa ser o mesmo do site.
 */
function requestComesFromSite(req: http.IncomingMessage): boolean {
  const host = req.headers.host;
  if (requestHostIsOrigin(req.headers.origin, host)) return true;
  if (!req.headers.origin && requestHostIsOrigin(req.headers.referer, host)) return true;
  return false;
}

/**
 * Repassa /deploy-api/* para o agente local em 127.0.0.1:3060.
 * Assim o painel funciona por localhost ou pelo IP da rede, enquanto a porta
 * 3060 continua fechada para fora.
 */
function deployProxyPlugin() {
  const agent = new URL(DEPLOY_AGENT_TARGET);
  return {
    name: "motos02-deploy-proxy",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || "";
        if (url !== "/deploy-api" && !url.startsWith("/deploy-api/") && !url.startsWith("/deploy-api?")) {
          return next();
        }

        const targetPath = url.slice("/deploy-api".length) || "/";
        const headers = { ...req.headers, host: agent.host };
        delete headers["x-deploy-token"];
        if (requestComesFromSite(req)) {
          const token = readDeployToken();
          if (token) headers["x-deploy-token"] = token;
        }

        const proxyReq = http.request(
          {
            host: agent.hostname,
            port: agent.port || 80,
            method: req.method,
            path: targetPath,
            headers,
          },
          (proxyRes) => {
            res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
            proxyRes.pipe(res);
          },
        );

        proxyReq.on("error", () => {
          if (res.headersSent) return res.end();
          res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
          res.end(
            JSON.stringify({
              ok: false,
              error: "Agente de deploy offline. Rode: pm2 restart motos02-deploy-agent",
            }),
          );
        });

        req.pipe(proxyReq);
      });
    },
  };
}

//const proxyPlugins = isPreview ? [readdyJsxRuntimeProxyPlugin()] : [];
// https://vite.dev/config/
export default defineConfig({
  define: {
    __BASE_PATH__: JSON.stringify(base),
    __IS_PREVIEW__: JSON.stringify(isPreview),
    __READDY_PROJECT_ID__: JSON.stringify(process.env.PROJECT_ID || ""),
    __READDY_VERSION_ID__: JSON.stringify(process.env.VERSION_ID || ""),
    __READDY_AI_DOMAIN__: JSON.stringify(process.env.READDY_AI_DOMAIN || ""),
  },
  plugins: [
    // ...proxyPlugins,
    deployProxyPlugin(),
    react(),
    AutoImport({
      imports: [
        {
          react: [
            ["default", "React"],
            "useState",
            "useEffect",
            "useContext",
            "useReducer",
            "useCallback",
            "useMemo",
            "useRef",
            "useImperativeHandle",
            "useLayoutEffect",
            "useDebugValue",
            "useDeferredValue",
            "useId",
            "useInsertionEffect",
            "useSyncExternalStore",
            "useTransition",
            "startTransition",
            "lazy",
            "memo",
            "forwardRef",
            "createContext",
            "createElement",
            "cloneElement",
            "isValidElement",
          ],
        },
        {
          "react-router-dom": [
            "useNavigate",
            "useLocation",
            "useParams",
            "useSearchParams",
            "Link",
            "NavLink",
            "Navigate",
            "Outlet",
          ],
        },
        // React i18n
        {
          "react-i18next": ["useTranslation", "Trans"],
        },
      ],
      dts: true,
    }),
  ],
  base,
  build: {
    sourcemap: true,
    outDir: 'out',
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3050,
    host: "0.0.0.0",
  },
});
