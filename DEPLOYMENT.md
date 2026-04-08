# Desktop Application Setup

Complete guide for installing and configuring the Fansly AI ChatBot on Windows.

**Estimated time:** 20-30 minutes

---

## Prerequisites

Before starting, ensure you have:

### Required Software
- [Node.js 20+](https://nodejs.org/) - Download and install from official website
- [Git](https://git-scm.com/) - For cloning the repository
- [Dolphin Anty Browser](https://anty.dolphin.ru.com) - Antidetect browser

### Required Information
- **Gateway URL** - Your deployed gateway server address
- **License Key** - Provided by gateway administrator
- **Fansly Account** - Active creator account with login credentials

### System Requirements
- Windows 10/11 (64-bit)
- 4 GB RAM minimum
- Stable internet connection

---

## Step 1: Clone and Install

Open PowerShell or Command Prompt:

```powershell
# Navigate to your workspace
cd C:\Projects

# Clone repository
git clone https://github.com/yourusername/fansly-ai-chatbot.git
cd fansly-ai-chatbot

# Install dependencies (takes 2-3 minutes)
npm install
```

**Expected result:** All packages installed without errors.

---

## Step 2: Configure Gateway Connection

Create `.env` file in project root:

```powershell
# Create file
New-Item -Path .env -ItemType File
```

Add your gateway URL:

```env
GATEWAY_BASE_URL=https://your-gateway.railway.app
```

**Important:**
- No trailing slash
- Use HTTPS for production
- HTTP allowed for local testing only

---

## Step 3: Setup Dolphin Anty Browser

### Install and Launch

1. Download from [anty.dolphin.ru.com](https://anty.dolphin.ru.com)
2. Run installer
3. Complete installation
4. Launch application

### Create Browser Profile

1. Click **"Create Profile"**
2. Configure settings:

**Basic:**
- **Profile Name:** `Fansly Worker 1` (or any descriptive name)
- **Operating System:** Windows 10/11
- **Browser:** Chrome (latest)

**Proxy (Optional but recommended):**
- **Type:** HTTP or SOCKS5
- **Host:** Your proxy server
- **Port:** Proxy port
- **Credentials:** If required
- Test connection before saving

**Fingerprint:**
- **Screen Resolution:** 1920x1080 (recommended)
- **WebGL/Canvas:** Randomized (default)
- Leave other settings as default

3. Click **"Create"** to save profile

### Get Profile ID

**Method 1:** Right-click profile → **"Copy Profile ID"**

**Method 2:** Open profile settings → Find **"Profile ID"** field

**Format:** Alphanumeric string (example: `abc123def456`)

**Save this ID** - you'll need it when creating workers.

### Test Profile

1. Click **"Start"** on your profile
2. Browser window opens
3. Navigate to `https://fansly.com`
4. Verify page loads correctly
5. Close browser

⚠️ **Don't login to Fansly yet** - worker will handle first login automatically.

---

## Step 4: Launch Application

### Development Mode (Recommended for first run)

```powershell
npm run dev
```

Application window opens with development tools enabled.

### Production Mode

```powershell
# Build application
npm run build:prod

# Create executable
npm run release:win

# Run from build folder
cd win-unpacked
./Fansly-AI.exe
```

**Expected result:** Application launches and shows license activation screen.

---

## Step 5: Activate License

On first launch:

1. **Enter License Key**
   - Paste your license key
   - Key is case-sensitive
   - Example format: `PUBLIC_DEMO_LICENSE_001`

2. **Click "Activate"**

The application validates your license with the gateway server.

**Success indicators:**
- License screen closes
- Main application opens
- Workers screen displayed

**Common errors:**

| Error | Cause | Solution |
|-------|-------|----------|
| "License activation failed" | Invalid key | Verify key spelling |
| "Gateway unavailable" | Can't reach server | Check `GATEWAY_BASE_URL` |
| "Network error" | No internet | Check connection |

---

## Step 6: Create Worker

### Open Worker Configuration

1. Click **"Add Worker"** button
2. Configuration dialog opens

### Configure Worker Settings

| Field | Description | Example | Required |
|-------|-------------|---------|----------|
| **Name** | Display name for worker | `Main Worker` | Yes |
| **Anty Profile ID** | From Step 3 | `abc123def456` | Yes |
| **AI Config** | Select from dropdown | `Default Config - gpt-4` | Yes |

**AI Config dropdown** shows all configurations from your gateway. If empty, create a config in gateway first (see [Gateway Deployment](./GATEWAY_DEPLOYMENT.md)).

### Save Worker

1. Click **"Save"**
2. Worker appears in list with status: **Stopped**

---

## Step 7: Start Worker

### Initial Launch

1. Find your worker in the list
2. Click **"Start"** button

**What happens:**
```
1. Application validates configuration
2. Spawns worker process
3. Connects to Dolphin Anty API
4. Launches browser with your profile
5. Navigates to Fansly
```

### First-Time Login

⚠️ **Manual login required on first run**

1. Browser opens at Fansly login page
2. **Manually enter your credentials:**
   - Email/username
   - Password
   - Complete 2FA if enabled
3. Wait for page to load completely
4. Worker detects successful login
5. Browser session saved in profile

**Subsequent runs:** Automatic login using saved session.

### Monitor Status

Worker status changes:
- **Stopped** (Gray) → **Starting** (Yellow) → **Running** (Green)

**Running status** means worker is actively monitoring messages.

---

## Step 8: Verify Operation

### Check Worker Logs

Click **"View Logs"** button to open log file location.

**Log file:** `data/logs/worker-<WORKER_ID>.log`

**Expected entries:**
```
[timestamp] {"step":"worker_started","worker_id":"..."}
[timestamp] {"step":"browser_connected","profile_id":"..."}
[timestamp] {"step":"fansly_loaded"}
[timestamp] {"step":"messages_ready"}
```

### Test Automation

1. Send a test message to your Fansly account (from another account)
2. Watch worker logs for message detection
3. Verify AI response is generated and sent
4. Check message appears correctly in conversation

---

## Step 9: Setup Mass Messages (Optional)

Automate scheduled messages to subscriber lists.

### Navigate to Mailings

1. Click **"Mailings"** in sidebar
2. Click **"Create Table"**

### Configure Mailing Table

| Field | Description | Example |
|-------|-------------|---------|
| **Name** | Table identifier | `Morning Greetings` |
| **Worker** | Which worker sends | `Main Worker` |
| **Include Lists** | Recipient lists | `Subscribers, VIP` |
| **Exclude Lists** | Skip these lists | `Blocked` (optional) |

⚠️ **Lists must exist on Fansly** - Create them on Fansly website first.

### Add Mailing Rules

1. Click **"Add Rule"**
2. Configure schedule:

**Schedule Options:**
- **Daily** - Every day at specified time
- **Weekly** - Specific day (Monday, Tuesday, etc.)

**Time Format:** `HH:MM` (24-hour)
- Examples: `09:00`, `14:30`, `22:00`
- Timezone: Moscow (UTC+3)

**Message Content:**
- Text message (supports emojis)
- Optional media files from Fansly vault

**Media Files:**
- Album name from your vault
- Comma-separated filenames
- Example: `morning.jpg, video.mp4`

### Example Configuration

```
Rule 1: Daily Morning Message
├── Schedule: Daily
├── Time: 09:00
├── Message: "Good morning! ☀️ Have a great day!"
└── Files: morning_greeting.jpg

Rule 2: Weekly Friday Message
├── Schedule: Friday
├── Time: 18:00
├── Message: "Weekend vibes! 🎉"
└── Files: friday_video.mp4
```

### Save and Activate

1. Review all rules
2. Click **"Save"**
3. Worker executes rules automatically on schedule

**Next Run Badge** shows when rule executes next.

---

## Stopping Workers

### Graceful Stop

1. Find worker in list
2. Click **"Stop"** button
3. Worker completes current task
4. Browser closes gracefully
5. Process terminates

**Typical stop time:** 5-10 seconds

### Force Stop

If worker doesn't respond:

1. Click **"Force Stop"**
2. Process killed immediately
3. Browser closed forcefully

⚠️ Use only when necessary - may interrupt active operations.

---

## Data Storage

### Development Mode
```
.dev-data/              # Git-ignored
├── .env
├── workers.json
├── mass_messages.json
├── jobs.json
└── logs/
    └── worker-<ID>.log
```

### Production Mode
```
data/                   # Next to .exe
├── .env
├── workers.json
├── mass_messages.json
├── jobs.json
└── logs/
    └── worker-<ID>.log
```

**Portable:** Move entire folder anywhere, data travels with it.

---

## Troubleshooting

### Worker Won't Start

**Error:** Worker crashes immediately

**Possible causes:**
- Dolphin Anty not running
- Invalid Profile ID
- Profile deleted
- Configuration missing

**Solutions:**

1. **Verify Dolphin Anty is running:**
   - Open Dolphin Anty application
   - Check it's not crashed
   - Restart if needed

2. **Check Profile ID:**
   - Open Dolphin Anty
   - Find your profile
   - Copy Profile ID again
   - Update worker configuration

3. **Test profile manually:**
   - Click "Start" in Dolphin Anty
   - Navigate to fansly.com
   - If fails, recreate profile

4. **Check worker logs:**
   - Open: `data/logs/worker-<ID>.log`
   - Look for error messages
   - Common errors listed below

**Common log errors:**

| Error | Cause | Solution |
|-------|-------|----------|
| `Profile not found` | Wrong Profile ID | Verify in Dolphin Anty |
| `Connection refused` | Anty not running | Start Dolphin Anty |
| `ANTY_UNAVAILABLE` | Can't connect to Anty | Check Anty API is enabled |

---

### Session Expired

**Error:** `Session expired, login required` in logs

**Cause:** Fansly logged you out (cookies expired after 7-30 days)

**Solution:**

1. Stop worker
2. In Dolphin Anty, click "Start" on profile
3. Browser opens
4. Manually login to Fansly
5. Close browser
6. Start worker again

---

### Mass Messages Not Sending

**Issue:** Rules created but no messages sent

**Checklist:**

1. ✅ Worker is running (status: **Running** green)
2. ✅ Time format is correct: `HH:MM` (09:00, not 9:00)
3. ✅ Lists exist on Fansly (exact spelling matters)
4. ✅ Media files exist in vault
5. ✅ Album names are correct

**Check logs:**
- Open worker logs
- Look for `Mass message started` entries
- Check for error messages

---

### Gateway Connection Failed

**Error:** `Gateway unavailable` or timeout errors

**Solutions:**

1. **Verify Gateway URL:**
   - Check `.env` file
   - Ensure URL is correct
   - Test in browser: `https://your-gateway.railway.app/healthz`
   - Should return: `{"ok":true,"db":true}`

2. **Check internet connection:**
   - Verify you're online
   - Check firewall settings
   - Try disabling VPN temporarily

3. **Verify Gateway is running:**
   - Login to Railway dashboard
   - Check Gateway service status
   - View deployment logs for errors

---

### Application Won't Launch

**Issue:** Window doesn't open or crashes immediately

**Solutions:**

1. **Check Node.js version:**
   ```powershell
   node --version  # Should be 20.0.0 or higher
   ```

2. **Reinstall dependencies:**
   ```powershell
   npm run clean
   npm install
   ```

3. **Try rebuilding:**
   ```powershell
   npm run build
   npm start
   ```

4. **Check system compatibility:**
   - Windows 10 version 1903+ required
   - 64-bit system required
   - Check antivirus isn't blocking

---

## Updating Application

### Pull Latest Changes

```powershell
# Stop all workers first
# Then update:
git pull origin main

# Reinstall dependencies if package.json changed
npm install

# Rebuild
npm run build

# Restart
npm start
```

### Backup Before Updating

```powershell
# Backup data folder
Copy-Item -Path "data" -Destination "data_backup" -Recurse
```

---

## Best Practices

### Security

- ❌ Never commit `.env` files to Git
- ❌ Never share license keys publicly
- ❌ Never share Anty profiles between accounts
- ✅ Use strong passwords for Fansly
- ✅ Enable 2FA when possible
- ✅ Use proxies for anonymity

### Operation

- Start with small test lists for mass messages
- Monitor worker logs regularly
- Keep Dolphin Anty updated
- Backup worker configs periodically
- Use one worker per Fansly account

### Performance

- Expected RAM usage: 400-700 MB per worker
- Expected CPU usage: 10-25% per worker
- Close unused applications to free resources
- Use SSD for better performance

---

## Next Steps

After successful setup:

- ✅ Customize AI prompt in gateway
- ✅ Create multiple workers for different accounts
- ✅ Setup mass mailings for recurring messages
- ✅ Monitor performance and optimize settings
- ✅ Explore advanced features

---

## Support

**Related Documentation:**
- [Main README](./README.md) - Project overview
- [Gateway Deployment](./GATEWAY_DEPLOYMENT.md) - Server setup

**Technical Resources:**
- [Node.js Documentation](https://nodejs.org/docs)
- [Electron Documentation](https://electronjs.org/docs)
- [Dolphin Anty Support](https://anty.dolphin.ru.com)

---

## Project Note

This deployment flow reflects the original 2023 setup. Some integrations, models, or workflow nodes may need a small update to match current tooling.

---

**Your Fansly AI automation is now ready to work!**
