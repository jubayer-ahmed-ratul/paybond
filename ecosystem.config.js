/**
 * PM2 Ecosystem Configuration for PayBond
 * 
 * Runs the app in cluster mode with built-in load balancing.
 * PM2 will automatically distribute incoming requests across multiple instances.
 * 
 * Usage:
 *   npm install -g pm2
 *   npm run build
 *   pm2 start ecosystem.config.js
 *   pm2 logs paybond
 *   pm2 monit
 */

module.exports = {
  apps: [
    {
      name: 'paybond',
      script: './dist/server.js',
      instances: 'max', // or specify a number like 4
      exec_mode: 'cluster',
      
      // Auto-restart configuration
      watch: false,
      max_memory_restart: '500M',  // Auto-restart if memory exceeds 500MB
      min_uptime: '10s',
      max_restarts: 10,
      
      // Auto-scaling based on load (PM2 Plus feature - paid)
      // autorestart: true,
      // max_memory_restart: '1G',
      
      // Environment variables
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
      env_development: {
        NODE_ENV: 'development',
        PORT: 5000,
      },
      
      // Logging
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      
      // Graceful shutdown
      kill_timeout: 5000,
      listen_timeout: 3000,
      shutdown_with_message: true,
    },
  ],
};
