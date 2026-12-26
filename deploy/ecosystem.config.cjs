module.exports = {
  apps: [
    {
      name: "krikbuzz-live-api",
      cwd: "./server",
      script: "dist/index.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5_000,
      env: {
        NODE_ENV: "production",
        PORT: 4000
      }
    }
  ]
};
