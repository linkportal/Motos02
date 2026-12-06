module.exports = {
  apps: [
    {
      name: 'motos02',
      script: './node_modules/vite/bin/vite.js',
      args: '--host 0.0.0.0 --port 3050',
      cwd: __dirname,
      interpreter: 'node',
      autorestart: true,
      max_restarts: 10,
    },
    {
      name: 'motos02-deploy-agent',
      script: './scripts/deploy-agent.cjs',
      cwd: __dirname,
      interpreter: 'node',
      autorestart: true,
      max_restarts: 10,
    },
  ],
};
