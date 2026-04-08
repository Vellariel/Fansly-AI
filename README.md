# Fansly AI ChatBot

**Intelligent conversation automation for Fansly creators**

A Windows desktop application that uses AI to automate conversations on Fansly. Built with Electron, React, and OpenAI's GPT models, it handles incoming messages naturally while you focus on content creation.

---

## What It Does

This application connects to your Fansly account through a secure browser profile and monitors incoming messages. When someone writes to you, the AI reads the conversation history, generates a contextual response matching your personality, and sends it automatically.

**Core Features:**

- **Autonomous Chat Management** - Monitors all conversations and responds intelligently
- **Personality-Driven AI** - Customizable system prompts that match your communication style
- **Scheduled Mass Messages** - Send media and text to subscriber lists on autopilot
- **Multi-Account Support** - Run multiple workers for different Fansly accounts
- **Browser Fingerprinting** - Integrates with Dolphin Anty for secure automation
- **Portable Installation** - No installation required, runs from any folder

---

## System Requirements

### Operating System
- **Windows 10** (64-bit, version 1903 or later)
- **Windows 11** (64-bit)

### Software Dependencies
- **[Node.js 20+](https://nodejs.org/)** - JavaScript runtime for running the application
- **[Git](https://git-scm.com/)** - Version control for cloning the repository
- **[Dolphin Anty Browser](https://anty.dolphin.ru.com)** - Antidetect browser for secure automation

### Required Accounts & Services
- **Fansly Creator Account** - Your creator account with active subscribers
- **OpenAI API Key** - For AI response generation ([platform.openai.com](https://platform.openai.com))
- **Gateway Server** - Backend service (deployment instructions included)
- **License Key** - Obtained from gateway administrator

### Hardware Recommendations
- **4 GB RAM** minimum (8 GB recommended for multiple workers)
- **1 GB free disk space** for application and logs
- **Stable internet connection** for real-time message processing

---

## Quick Start

### 1. Clone Repository

```bash
git clone https://github.com/yourusername/fansly-ai-chatbot.git
cd fansly-ai-chatbot
```

### 2. Install Dependencies

```bash
npm install
```

This installs all required packages including Electron, React, Playwright, and other dependencies.

### 3. Deploy Gateway Server

The application requires a backend server for license validation and AI configuration.

**→ Follow the complete guide:** [Gateway Deployment](./GATEWAY_DEPLOYMENT.md)

This guide covers:
- Deploying to Railway (free hosting)
- PostgreSQL database setup
- Creating licenses and AI configurations
- Environment variables configuration

### 4. Configure Application

Create `.env` file in project root:

```env
GATEWAY_BASE_URL=https://your-gateway.railway.app
```

Replace with your actual gateway URL from deployment step.

### 5. Launch Application

**Development mode** (with hot reload):
```bash
npm run dev
```

**Production build**:
```bash
npm run build:prod
npm run release:win
```

The executable will be in `win-unpacked/` folder.

### 6. Complete Setup

On first launch, you'll need to:

1. **Activate License** - Enter your license key from gateway
2. **Create Worker** - Configure browser profile and Fansly account
3. **Setup Dolphin Anty** - Create antidetect browser profile
4. **Start Automation** - Launch worker to begin monitoring messages

**→ Detailed setup instructions:** [Desktop Deployment](./DEPLOYMENT.md)

This guide includes:
- Step-by-step worker configuration
- Dolphin Anty browser setup
- First-time login process
- Mass messages configuration
- Troubleshooting common issues

---

## Project Structure

```
fansly-ai-chatbot/
│
├── electron/                    # Main Electron process
│   ├── main.ts                  # Application core, IPC handlers
│   ├── preload.ts               # Secure renderer bridge
│   ├── jobsStore.ts             # Mass message job queue
│   ├── massMessagesStore.ts     # Mailing rules storage
│   └── massMessagesCacheStore.ts # Execution cache
│
├── renderer/                    # React user interface
│   ├── src/
│   │   ├── ui/
│   │   │   ├── App.tsx          # Root component
│   │   │   ├── components/      # Reusable UI components
│   │   │   ├── screens/         # Main application screens
│   │   │   │   ├── WorkersScreen.tsx
│   │   │   │   ├── MailingsScreen/
│   │   │   │   └── LicenseScreen.tsx
│   │   │   └── theme/           # Design system
│   │   └── main.tsx             # React entry point
│   ├── index.html               # HTML template
│   └── vite.config.ts           # Vite bundler config
│
├── worker/                      # Browser automation
│   ├── index.ts                 # Main automation loop
│   ├── browser.ts               # Dolphin Anty integration
│   ├── gateway.ts               # Gateway API client
│   ├── selectors.ts             # Fansly page selectors
│   └── types.ts                 # TypeScript definitions
│
├── shared/                      # Shared code
│   ├── config.ts                # Environment configuration
│   ├── ipc.ts                   # IPC channel definitions
│   ├── workersStore.ts          # Worker registry
│   ├── apiTypes.ts              # API type definitions
│   └── errorMap.ts              # Error handling utilities
│
├── Fansly-AI-Gateway/           # Backend server (Node.js + Fastify)
│   ├── src/
│   │   ├── index.js             # Server entry point
│   │   ├── routes/              # API routes
│   │   ├── services/            # Business logic
│   │   ├── db/                  # Database layer
│   │   └── config/              # Server configuration
│   └── package.json
│
├── system_promt.txt             # Default AI personality prompt
├── package.json                 # Dependencies and scripts
├── tsconfig.json                # TypeScript configuration
├── electron-builder.yml         # Build configuration
│
├── README.md                    # This file
├── DEPLOYMENT.md                # Desktop setup guide
└── GATEWAY_DEPLOYMENT.md        # Server deployment guide
```

---

## How It Works

### Architecture Overview

The system consists of three main components:

**1. Desktop Application** (Electron + React)
- Provides the user interface for managing workers and settings
- Handles license activation and configuration
- Spawns and monitors worker processes
- Stores data locally in portable format

**2. Worker Process** (Playwright Automation)
- Connects to Dolphin Anty browser via local API
- Opens your Fansly account in isolated browser profile
- Monitors message threads for new unread messages
- Extracts conversation history and sends to gateway
- Receives AI-generated response and types it naturally
- Handles mass message scheduling and execution

**3. Gateway Server** (Fastify + PostgreSQL)
- Validates license keys using HMAC authentication
- Stores AI configurations and system prompts
- Interfaces with OpenAI API for response generation
- Tracks active sessions and usage

### Workflow

```
1. Desktop App activates with license key
   ↓
2. User creates worker with Anty profile ID
   ↓
3. Worker launches Dolphin Anty browser
   ↓
4. Browser navigates to Fansly messages
   ↓
5. Worker detects unread message
   ↓
6. Extracts conversation history
   ↓
7. Sends to Gateway with config ID
   ↓
8. Gateway queries OpenAI API
   ↓
9. AI generates contextual response
   ↓
10. Worker types and sends reply
    ↓
11. Loop continues, monitoring for new messages
```

### Data Storage

**Development Mode:**
```
.dev-data/          # Git-ignored, local to project
├── .env            # Environment variables
├── workers.json    # Worker configurations
├── jobs.json       # Scheduled jobs
└── logs/           # Worker logs
```

**Production Mode:**
```
data/               # Next to .exe file (portable)
├── .env
├── workers.json
├── jobs.json
└── logs/
```

All data travels with the application, making it fully portable.

---

## Security & Privacy

**Credentials Protection:**
- License keys hashed with HMAC-SHA256
- OpenAI API keys stored encrypted in gateway database
- No credentials stored in application code
- `.env` files excluded from version control

**Browser Isolation:**
- Each worker uses separate Dolphin Anty profile
- Full browser fingerprint isolation
- Cookies and sessions stored separately
- Proxy support for IP anonymization

**Data Handling:**
- All conversation data processed in memory
- No message content stored permanently
- Logs contain only metadata, not message text
- Local data stored in portable folder only

---

## Development

### Build Commands

```bash
# Install dependencies
npm install

# Development mode (hot reload)
npm run dev

# Build for production
npm run build:prod

# Create Windows executable
npm run release:win

# Clean build artifacts
npm run clean
```

### File Watching

Development mode watches for changes:
- **Electron main** - Auto-rebuilds with tsup
- **Worker scripts** - Auto-rebuilds with tsup
- **Renderer** - Hot-reloads with Vite

### Debugging

**Main Process:**
- Logs output to console
- Worker logs in `.dev-data/logs/`

**Renderer Process:**
- Open DevTools: `Ctrl+Shift+I` (in dev mode)
- React DevTools available
- Console logs visible in browser tools

---

## Troubleshooting

### Application Won't Start

**Check Node.js version:**
```bash
node --version  # Should be 20.0.0 or higher
```

**Reinstall dependencies:**
```bash
npm run clean
npm install
```

### Worker Crashes

**Common causes:**
- Dolphin Anty not running
- Invalid profile ID
- Fansly session expired

**Solution:** Check worker logs in `data/logs/worker_<ID>.log`

### Gateway Connection Failed

**Verify configuration:**
1. Check `.env` file for correct `GATEWAY_BASE_URL`
2. Test gateway health: `https://your-gateway.railway.app/healthz`
3. Ensure license is active in gateway database

**→ Complete troubleshooting guide:** [DEPLOYMENT.md](./DEPLOYMENT.md#troubleshooting)

---

## License Management

Licenses are managed through the gateway server:

**Create License:**
```sql
INSERT INTO licenses (key_hash, status, issued_to)
VALUES ('hmac_hash_here', 'active', 'Client Name');
```

**Revoke License:**
```sql
UPDATE licenses SET status = 'revoked' WHERE id = 1;
```

**View Active Sessions:**
```sql
SELECT * FROM license_sessions WHERE ended_at IS NULL;
```

**→ Full license guide:** [GATEWAY_DEPLOYMENT.md](./GATEWAY_DEPLOYMENT.md#step-7-create-license)

---

## Contributing

This repository is prepared for open-source publication. If you publish your own fork, keep deployment-specific prompts, credentials, and account identifiers out of version control.

---

## License

Licensed under the MIT License. See [LICENSE](./LICENSE).

---

## Support

**Documentation:**
- [Desktop Deployment Guide](./DEPLOYMENT.md) - Complete setup instructions
- [Gateway Deployment Guide](./GATEWAY_DEPLOYMENT.md) - Server configuration

**Technical Requirements:**
- Node.js 20+ documentation: [nodejs.org/docs](https://nodejs.org/docs)
- Electron documentation: [electronjs.org/docs](https://electronjs.org/docs)
- Playwright documentation: [playwright.dev](https://playwright.dev)

---

## Project Note

This repository preserves the original 2023 implementation. Depending on your environment, some AI models, prompts, or automation nodes may require a small refresh before current-day use.

---

**Built with care for Fansly creators who value their time.**
