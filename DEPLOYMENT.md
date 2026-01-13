# Deployment Guide

This bot is designed to be easily deployed on any VPS (Virtual Private Server) or local machine using Node.js and PM2.

## Prerequisites

- **Node.js**: Version 16 or higher.
- **NPM**: Manager usually comes with Node.js.
- **Git**: To clone the repository.
- **PM2**: Process manager for Node.js (installed automatically via `package.json` or globally).

## Installation

1.  **Clone the repository:**
    ```bash
    git clone <your-repo-url>
    cd 9b-tg-bot
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Configure Environment:**
    - Copy `.env.example` to `.env`:
        ```bash
        cp .env.example .env
        # or on Windows
        copy .env.example .env
        ```
    - Edit `.env` and add your `TELEGRAM_BOT_TOKEN` and `ADMIN_CHAT_ID`.

## Deployment with PM2

PM2 is used to keep the bot running in the background and restart it automatically if it crashes or the server reboots.

1.  **Start the bot:**
    ```bash
    npm run pm2:start
    ```
    This command uses `ecosystem.config.js` with the following optimized settings:
    - Auto-restart on crash
    - Log merging (stdout/stderr)
    - Memory limit restart (200MB)

2.  **Monitor the bot:**
    ```bash
    npm run pm2:monitor
    ```

3.  **Check logs:**
    ```bash
    npm run pm2:logs
    ```

4.  **Stop/Restart:**
    ```bash
    npm run pm2:stop
    npm run pm2:restart
    ```

## Data Persistence

- Order data is stored in `data/orders.json`.
- This file is preserved across restarts.
- **Backup Strategy**: Regularly backup the `data/` folder if order history is critical.

## Troubleshooting

- **Bot not starting?** Check `npm run pm2:logs` for error details.
- **Token errors?** Verify `.env` file exists and has the correct `TELEGRAM_BOT_TOKEN`.
