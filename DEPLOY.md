# Deploy do Motos02

O painel do site tem a página **Admin → Deploy / Publicar** (`/admin/deploy`), que publica
o código desta máquina no GitHub sem precisar abrir o terminal.

Ela conversa com um pequeno agente local: `scripts/deploy-agent.cjs`.

## O que o botão faz

1. `git add -A` — seleciona tudo que não está no `.gitignore`
   (`.env`, `node_modules`, `out`, `_Bak`, `.deploy-token` ficam de fora).
2. `git commit -m "<mensagem do painel>"` — só se houver algo novo.
3. `git push origin HEAD` — envia para `https://github.com/linkportal/Motos02`.

O resultado de cada passo aparece na própria página.

## Como manter o agente ligado

Com o PM2 (já usado pelo site):

```powershell
pm2 start ecosystem.config.cjs
pm2 save
```

O agente sobe como `motos02-deploy-agent` e é restaurado junto com o site no logon
(tarefa agendada `PM2 Resurrect`).

Sem PM2, em um terminal separado:

```powershell
npm run deploy:agent
```

## Como o painel fala com o agente

O painel **não** chama `http://127.0.0.1:3060` direto do navegador. Ele chama
`/deploy-api/...` no **mesmo endereço em que o site foi aberto** e o Vite repassa
para o agente local:

```
Navegador → http://<endereço-do-site>:3050/deploy-api → Vite → http://127.0.0.1:3060
```

Assim funciona tanto em `localhost` quanto pelo IP da máquina
(ex.: `http://192.168.15.10:3050`), de qualquer computador da rede.
A porta 3060 continua fechada para fora — não é preciso liberá-la no firewall.

## Portas

| Serviço | Endereço |
| --- | --- |
| Site (Vite) | http://localhost:3050 (e `http://<IP-da-máquina>:3050` na rede) |
| Agente de deploy | http://127.0.0.1:3060 (interno; o site faz o repasse) |

Se a porta 3060 estiver ocupada, defina `DEPLOY_PORT` antes de iniciar o agente e
`VITE_DEPLOY_AGENT_URL` no `.env` do site.

## Segurança

- O agente escuta **somente** em `127.0.0.1` — outras máquinas não conseguem acessá-lo.
- O Vite injeta o token (`.deploy-token`) no repasse apenas quando a requisição vem
  de uma página do próprio site (`Origin` igual ao `Host`). Outro site não consegue
  usar o proxy para publicar.
- Para chamadas fora do navegador (curl, scripts), use o token em `.deploy-token`:

```powershell
$token = Get-Content .deploy-token -Raw
Invoke-RestMethod -Method Post http://127.0.0.1:3060/deploy `
  -Headers @{ 'x-deploy-token' = $token.Trim() } `
  -ContentType 'application/json' -Body '{"message":"Deploy via script"}'
```

O `.deploy-token` é gerado automaticamente na primeira execução e não vai para o Git.

## Site público, domínio e GitHub Pages

Além do site local (`:3050`), cada push no `main` publica uma versão estática no
**GitHub Pages**, em **https://e-motos.net.br/**.

- Workflow: `.github/workflows/deploy-pages.yml` — roda `npm ci`, `npm run build`
  com `BASE_PATH=/`, copia `out/index.html` para `out/404.html` (rotas do SPA),
  cria `.nojekyll` e publica `out/`.
- `public/CNAME` contém `e-motos.net.br`; o domínio também está configurado em
  GitHub → repo → Settings → Pages → Custom domain.
- As variáveis usadas no build público estão em `.env.production`
  (`VITE_PUBLIC_SUPABASE_URL` e a chave *publishable*). O `.env` local continua
  fora do Git.

### DNS no registro.br

O domínio está registrado no **registro.br** e usa o DNS dele mesmo
(`b.sec.dns.br` / `c.sec.dns.br`). Na zona DNS do domínio:

| Nome | Tipo | Valor |
| --- | --- | --- |
| `e-motos.net.br` (raiz, sem nome) | A | `185.199.108.153` |
| `e-motos.net.br` (raiz) | A | `185.199.109.153` |
| `e-motos.net.br` (raiz) | A | `185.199.110.153` |
| `e-motos.net.br` (raiz) | A | `185.199.111.153` |
| `www` | CNAME | `linkportal.github.io` |

Remova qualquer A antigo do domínio (hoje aponta para `52.37.165.222`, que
devolve 404). Opcionalmente, adicione os AAAA do GitHub Pages:
`2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`,
`2606:50c0:8003::153`.

Depois que o DNS propagar, o GitHub emite o certificado HTTPS
(Settings → Pages → *Enforce HTTPS*).

## Backup do código (somente na versão local)

Em **Admin → Backup e Restauração** existe o card **Backup do código (.zip)**. Ele é
executado pelo agente local, porque precisa ler os arquivos desta máquina — por isso
não aparece funcional no site do GitHub Pages (lá o card só explica que é local).

| Ação | O que faz |
| --- | --- |
| **Fazer backup do código** | Cria `backups/code/codigo-AAAAMMDD-HHMMSS.zip` e baixa o arquivo |
| **Testar (sem alterar)** | Abre o .zip, confere o CRC de cada entrada e compara com o código atual: novos, alterados, iguais e arquivos só no projeto |
| **Restaurar este backup** | Faz um backup automático do estado atual (`antes-restore-*.zip`), extrai o .zip para uma pasta temporária e sobrescreve os arquivos alterados |

Regras de segurança:

- O .zip **não** inclui `node_modules`, `out`, `dist`, `.git`, `_Bak`, `backups`,
  `.env`, `.env.local`, `.deploy-token` nem logs. `.env.example` e `.env.production`
  (chave pública) entram normalmente.
- A restauração nunca escreve nesses caminhos e **não apaga** arquivos que existem no
  projeto mas não estão no .zip — ela apenas cria/sobrescreve o que veio no arquivo.
- Endpoints: `GET /backup/code`, `POST /backup/code/create`,
  `GET /backup/code/download?name=...`, `POST /backup/code/test` e
  `POST /backup/code/restore` (com `{"name":"...","confirm":"RESTAURAR"}`), todos via
  `/deploy-api/...` e com o token injetado pelo Vite.
- A pasta mantém os **30 backups mais recentes**; os mais antigos são apagados.
- O script que monta/lê o .zip é `scripts/code-backup.ps1` (PowerShell + .NET, sem
  dependências novas).

## Observações

- O botão publica o **código**. Ele não faz build nem troca o site em produção: o site
  local continua rodando pelo servidor Vite desta máquina; o site público é
  reconstruído pelo GitHub Actions a cada push.
- Se o push falhar por autenticação, rode `git push` uma vez no terminal para o
  Git Credential Manager guardar as credenciais.

## Se o painel disser que o agente está desconectado

No computador servidor:

```powershell
pm2 list                                  # motos02 e motos02-deploy-agent devem estar online
pm2 restart motos02 motos02-deploy-agent  # aplica vite.config.ts e reinicia o agente
```

Teste pelo próprio site (de qualquer máquina da rede, trocando o IP):

```
http://192.168.15.10:3050/deploy-api/health
```

Deve responder um JSON com `"ok": true`.
