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

## Portas

| Serviço | Endereço |
| --- | --- |
| Site (Vite) | http://localhost:3050 |
| Agente de deploy | http://127.0.0.1:3060 |

Se a porta 3060 estiver ocupada, defina `DEPLOY_PORT` antes de iniciar o agente e
`VITE_DEPLOY_AGENT_URL` no `.env` do site.

## Segurança

- O agente escuta **somente** em `127.0.0.1` — outras máquinas não conseguem acessá-lo.
- O navegador só consegue disparar o deploy a partir de páginas locais
  (`localhost` / `127.0.0.1`). Sites externos são recusados.
- Para chamadas fora do navegador (curl, scripts), use o token em `.deploy-token`:

```powershell
$token = Get-Content .deploy-token -Raw
Invoke-RestMethod -Method Post http://127.0.0.1:3060/deploy `
  -Headers @{ 'x-deploy-token' = $token.Trim() } `
  -ContentType 'application/json' -Body '{"message":"Deploy via script"}'
```

O `.deploy-token` é gerado automaticamente na primeira execução e não vai para o Git.

## Observações

- O botão publica o **código**. Ele não faz build nem troca o site em produção: o site
  continua rodando pelo servidor Vite desta máquina.
- Se o push falhar por autenticação, rode `git push` uma vez no terminal para o
  Git Credential Manager guardar as credenciais.
