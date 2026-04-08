# Gateway Server Deployment

Complete guide for deploying the backend server on Railway.

**Estimated time:** 15-20 minutes

---

## Overview

The Gateway server handles:

- **License Validation** - HMAC-based authentication
- **Session Management** - Track active clients
- **AI Configuration** - Store prompts and settings
- **OpenAI Integration** - Generate AI responses
- **Database Management** - PostgreSQL storage

---

## Prerequisites

### Required Accounts
- [GitHub Account](https://github.com) - For repository access
- [Railway Account](https://railway.app) - Free hosting platform
- [OpenAI Account](https://platform.openai.com) - API key for AI

### Required Tools
- Web browser
- Text editor (for preparing data)
- PostgreSQL client (optional, for advanced management)

---

## Step 1: Create Railway Project

### Login to Railway

1. Go to [railway.app](https://railway.app)
2. Click **"Sign in with GitHub"**
3. Authorize Railway
4. Complete authentication

### Import Repository

1. Click **"New Project"**
2. Select **"Deploy from GitHub repo"**
3. Choose `fansly-ai-chatbot` repository
   - If not visible: **"Configure GitHub App"** → Grant access
4. Railway creates project with initial service

**Expected result:** Project created with one service.

---

## Step 2: Add PostgreSQL Database

### Create Database

1. In project dashboard, click **"New"**
2. Select **"Database"**
3. Choose **"Add PostgreSQL"**
4. Railway provisions database (30-60 seconds)

**Expected result:** PostgreSQL service active with green status.

### Note Database Credentials

Railway auto-generates:
- Database URL
- Username/password
- Connection details

You'll copy these in the next step.

---

## Step 3: Configure Gateway Service

### Set Root Directory

⚠️ **Critical:** Railway must deploy only the Gateway subfolder.

1. Click **Gateway service** (not database)
2. Go to **"Settings"** tab
3. Find **"Build"** section
4. Set **"Root Directory":**
   ```
   Fansly-AI-Gateway
   ```
5. Verify **"Start Command"** shows:
   ```
   npm start
   ```

Settings save automatically.

### Generate PEPPER Secret

PEPPER is used for HMAC license hashing. Generate a strong random value:

**Windows PowerShell:**
```powershell
[Convert]::ToBase64String([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

**Linux/Mac/Git Bash:**
```bash
openssl rand -base64 32
```

**Node.js:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

**Example output:**
```
j8fK2mN9pQ7rS1tU4vW6xY8zA3bC5dE7fG9hJ1kL3mN5oP==
```

**Copy this value** - you'll use it next.

### Copy Database URL

1. Go to Railway dashboard
2. Click **PostgreSQL** service
3. Go to **"Variables"** tab
4. Find **DATABASE_URL**
5. Click copy icon (📋)
6. URL copied to clipboard

Format: `postgres://user:pass@host:port/db`

### Add Environment Variables

1. Go to project dashboard
2. Click **Gateway service**
3. Go to **"Variables"** tab
4. Add these variables:

**Required Variables:**

| Variable | Value | Description |
|----------|-------|-------------|
| `PEPPER` | From previous step | HMAC secret |
| `DATABASE_URL` | From PostgreSQL | Database connection |

**How to add:**
1. Click **"New Variable"**
2. Enter name
3. Paste value
4. Click **"Add"**
5. Repeat for each

**Optional Variables (can use defaults):**

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `BODY_LIMIT` | `1048576` | Request size limit (1 MB) |
| `TRUST_PROXY` | `1` | Enable for Railway |

---

## Step 4: Deploy Gateway

### Trigger Deployment

Railway auto-deploys when variables are saved.

Or manually: Click **"Deploy"** button

### Monitor Deployment

1. Go to **"Deployments"** tab
2. Click latest deployment
3. Watch live logs

**Expected logs:**
```
[build] Installing dependencies...
[build] added 234 packages in 15s
[build] Running migrations...
[start] gateway listening on 3000
```

**Deployment stages:**
- **Building** (1-2 minutes)
- **Deploying** (30 seconds)
- **Active** (running)

**Expected result:** Service status shows **Active** with green indicator.

---

## Step 5: Setup Domain

### Generate Railway Domain

1. Click **Gateway service**
2. Go to **"Settings"** tab
3. Find **"Networking"** section
4. Click **"Generate Domain"**

Railway creates URL:
```
gateway-production-abc123.up.railway.app
```

**Copy this URL** - you'll use it in desktop app.

**Benefits:**
- ✅ Free
- ✅ Automatic SSL
- ✅ Instant activation
- ✅ No DNS configuration

### Alternative: Custom Domain (Optional)

1. Settings → Networking → **"Custom Domain"**
2. Enter: `gateway.yourdomain.com`
3. Railway shows CNAME record
4. Add CNAME to your DNS provider
5. Wait 5-30 minutes for propagation
6. SSL certificate auto-provisioned

---

## Step 6: Verify Deployment

### Test Health Endpoint

Open in browser or use curl:

```bash
curl https://gateway-production-abc123.up.railway.app/healthz
```

**Expected response:**
```json
{
  "ok": true,
  "db": true,
  "version": "gateway-0.2.0",
  "startedAt": "2024-11-06T12:00:00.000Z"
}
```

**Success indicators:**
- ✅ `"ok": true` - Server running
- ✅ `"db": true` - Database connected
- ✅ HTTP status 200
- ✅ Response within 1 second

**If "db": false:**
- Verify DATABASE_URL copied correctly
- Check PostgreSQL service is active
- View deployment logs for errors

---

## Step 7: Create License

### Connect to Database

Choose one method:

**Method A: Railway CLI**

```bash
# Install CLI
npm install -g @railway/cli

# Login
railway login

# Link to project
railway link

# Connect to PostgreSQL
railway connect postgres
```

You're now in PostgreSQL shell: `postgres=>`

**Method B: PostgreSQL Client**

1. Open PostgreSQL service in Railway
2. Go to **"Connect"** tab
3. Copy connection details
4. Open your SQL client (pgAdmin, TablePlus, etc.)
5. Create new connection
6. ⚠️ Enable SSL/TLS (required)

**Method C: Railway Web Interface**

1. PostgreSQL service → **"Data"** tab
2. Click **"Query"** button
3. Write SQL in browser

### Choose License Key

Create a unique, memorable key:

**Format recommendations:**
- Uppercase, numbers, underscores
- Identifiable
- 20+ characters

**Examples:**
- `PUBLIC_DEMO_LICENSE_001`
- `PROD_ACME_CORP_NOV2024`
- `DEV_LICENSE_12345`

**Your key:** `_____________________`

⚠️ **Save this plain key** - client enters it in desktop app.

### Generate HMAC Hash

Convert plain key to HMAC hash for database.

**Windows PowerShell:**
```powershell
$pepper = "YOUR_PEPPER_FROM_STEP_3"
$licenseKey = "PUBLIC_DEMO_LICENSE_001"
$hmac = [System.Security.Cryptography.HMACSHA256]::new([System.Text.Encoding]::UTF8.GetBytes($pepper))
$hash = $hmac.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($licenseKey))
[System.BitConverter]::ToString($hash).Replace("-", "").ToLower()
```

**Linux/Mac/Git Bash:**
```bash
PEPPER="YOUR_PEPPER_FROM_STEP_3"
LICENSE_KEY="PUBLIC_DEMO_LICENSE_001"
echo -n "$LICENSE_KEY" | openssl dgst -sha256 -hmac "$PEPPER" | cut -d' ' -f2
```

**Node.js:**
```bash
node -e "console.log(require('crypto').createHmac('sha256', 'YOUR_PEPPER').update('PUBLIC_DEMO_LICENSE_001').digest('hex'))"
```

**Example output:**
```
a3f5e8d2c1b4f7e9d0a6b8c5e2f1d3a4b7c9e0f2a5b8d1c4e7f0a3b6c9d2e5f8
```

**Copy this hash** - you'll insert it in database.

### Insert License

Run in PostgreSQL:

```sql
INSERT INTO licenses (key_hash, status, issued_to, note)
VALUES (
  'a3f5e8d2c1b4f7e9d0a6b8c5e2f1d3a4b7c9e0f2a5b8d1c4e7f0a3b6c9d2e5f8',
  'active',
  'Client Name',
  'Production license - November 2024'
);
```

### Get License ID

```sql
SELECT id, issued_to, status, issued_at
FROM licenses
WHERE key_hash = 'a3f5e8d2c1b4f7e9d0a6b8c5e2f1d3a4b7c9e0f2a5b8d1c4e7f0a3b6c9d2e5f8';
```

**Example output:**
```
 id | issued_to   | status | issued_at
----+-------------+--------+---------------------------
  1 | Client Name | active | 2024-11-06 12:00:00+00
```

**Write down License ID** (example: `1`)

---

## Step 8: Create AI Configuration

### Get OpenAI API Key

1. Go to [platform.openai.com](https://platform.openai.com)
2. Sign in
3. Navigate to **API Keys**
4. Click **"Create new secret key"**
5. Name it: `Fansly AI - Production`
6. Copy the key (format: `sk-proj-...` or `sk-...`)

⚠️ **Save immediately** - OpenAI shows it only once.

### Prepare System Prompt

Your repository includes default AI instructions in `system_promt.txt`.

**Copy to clipboard:**

**Windows:**
```powershell
Get-Content system_promt.txt | Set-Clipboard
```

**Linux/Mac:**
```bash
# macOS
cat system_promt.txt | pbcopy

# Linux
cat system_promt.txt | xclip -selection clipboard
```

**Or manually:** Open file → Select all → Copy

### Insert Configuration

Use dollar-quoted string for multi-line text:

```sql
INSERT INTO configs (
  license_id,
  name,
  system_prompt,
  model,
  temperature,
  top_p,
  max_output_tokens,
  reasoning_effort,
  openai_api_key
) VALUES (
  1,  -- Replace with YOUR license_id from Step 7
  'Default Config',
  $$
-- Paste entire system_promt.txt contents here --
SYSTEM CONFIG
- MAIN_LINK: https://fansly.com/your-profile
- MAIN_PLATFORM: Fansly
...
(full prompt content)
...
$$,
  'gpt-4',
  1.0,
  1.0,
  NULL,
  NULL,
  'sk-proj-YOUR_OPENAI_API_KEY_HERE'
);
```

**Parameter Guide:**

| Parameter | Recommended | Description |
|-----------|-------------|-------------|
| `license_id` | `1` | Your license ID |
| `name` | `'Default Config'` | Display name |
| `system_prompt` | File contents | AI instructions |
| `model` | `'gpt-4'` | OpenAI model |
| `temperature` | `1.0` | Creativity (0.0-2.0) |
| `top_p` | `1.0` | Sampling (0.0-1.0) |
| `max_output_tokens` | `NULL` | Length limit |
| `reasoning_effort` | `NULL` | For o1/o3 models |
| `openai_api_key` | `'sk-proj-...'` | Your API key |

### Verify Configuration

```sql
SELECT
  id,
  name,
  model,
  temperature,
  LENGTH(system_prompt) as prompt_length,
  LEFT(openai_api_key, 10) || '...' as key_preview
FROM configs
WHERE license_id = 1;
```

**Expected output:**
```
 id                  | name           | model | temp | prompt_length | key_preview
---------------------+----------------+-------+------+---------------+-------------
 550e8400-e29b-...   | Default Config | gpt-4 | 1.0  |        45234  | sk-proj-...
```

**Success indicators:**
- ✅ `prompt_length` ~40,000+ characters
- ✅ `key_preview` starts with `sk-`
- ✅ Config ID is UUID format

---

## Step 9: Test Gateway

### Test Health

```bash
curl https://your-gateway.railway.app/healthz
```

**Expected:**
```json
{"ok":true,"db":true}
```

### Test Config Retrieval

```bash
curl https://your-gateway.railway.app/configs \
  -H "X-License-Key: PUBLIC_DEMO_LICENSE_001" \
  -H "X-License-Session: sess_test123"
```

**Expected:**
```json
[
  {
    "id": "550e8400-...",
    "name": "Default Config",
    "model": "gpt-4"
  }
]
```

---

## Management Tasks

### Revoke License

```sql
UPDATE licenses
SET status = 'revoked'
WHERE id = 1;
```

All active sessions end automatically.

### Reactivate License

```sql
UPDATE licenses
SET status = 'active'
WHERE id = 1;
```

### Update AI Config

```sql
-- Update prompt
UPDATE configs
SET system_prompt = $$...new prompt...$$
WHERE id = '550e8400-...';

-- Update OpenAI key
UPDATE configs
SET openai_api_key = 'sk-new-key...'
WHERE id = '550e8400-...';

-- Update model
UPDATE configs
SET model = 'gpt-4-turbo', temperature = 0.9
WHERE id = '550e8400-...';
```

💡 Changes visible within 10 minutes (cache TTL).

### View Active Sessions

```sql
SELECT
  l.issued_to,
  ls.session_id,
  ls.last_seen_at,
  AGE(NOW(), ls.last_seen_at) as inactive_for
FROM license_sessions ls
JOIN licenses l ON l.id = ls.license_id
WHERE ls.ended_at IS NULL
ORDER BY ls.last_seen_at DESC;
```

### Force End Session

```sql
-- End all sessions for license
UPDATE license_sessions
SET ended_at = NOW()
WHERE license_id = 1 AND ended_at IS NULL;

-- End specific session
UPDATE license_sessions
SET ended_at = NOW()
WHERE session_id = 'sess_abc123...' AND ended_at IS NULL;
```

---

## Troubleshooting

### Database Connection Failed

**Error:** `"db": false` in /healthz response

**Solutions:**

1. Verify DATABASE_URL is correct:
   - Railway → PostgreSQL → Variables → DATABASE_URL
   - Copy exact value to Gateway service

2. Check PostgreSQL status:
   - Should show "Active" in dashboard
   - If crashed, restart service

3. Test connection:
   ```bash
   railway connect postgres
   ```

### Gateway Returns 500 Error

**Check deployment logs:**
```
Railway → Gateway → Deployments → Latest → View Logs
```

**Common errors:**

| Log Entry | Solution |
|-----------|----------|
| `Missing required envs: PEPPER` | Add PEPPER variable |
| `connect ECONNREFUSED` | Verify DATABASE_URL |
| `SyntaxError` | Check recent code changes |

**Try restarting:**
```
Railway → Gateway → Settings → Restart
```

### License Activation Fails

**Error in desktop app:** "License activation failed"

**Verify license:**
```sql
-- Check license exists
SELECT * FROM licenses WHERE id = 1;

-- Verify status is 'active'
SELECT status FROM licenses WHERE id = 1;
```

**Check HMAC generation:**
- Use same PEPPER as in Gateway
- Output should match `key_hash` in database

**Check Gateway logs:**
```
Look for: POST /auth/activate
Status should be: 200
```

### OpenAI Errors

**401 Unauthorized:**
- Verify OpenAI key in database
- Test key at platform.openai.com
- Generate new key if expired
- Update config with new key

**429 Rate Limited:**
- Check OpenAI usage dashboard
- Upgrade tier if needed
- Wait for rate limit reset (1 minute)

**502 Bad Gateway:**
- Check [status.openai.com](https://status.openai.com)
- If OpenAI down, wait for recovery

---

## Database Schema Reference

### licenses

```sql
CREATE TABLE licenses (
  id SERIAL PRIMARY KEY,
  key_hash TEXT UNIQUE NOT NULL,
  status TEXT DEFAULT 'active',
  issued_to TEXT,
  note TEXT,
  issued_at TIMESTAMP DEFAULT NOW()
);
```

### license_sessions

```sql
CREATE TABLE license_sessions (
  id SERIAL PRIMARY KEY,
  license_id INTEGER REFERENCES licenses(id) ON DELETE CASCADE,
  session_id TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  last_seen_at TIMESTAMP DEFAULT NOW(),
  ended_at TIMESTAMP,
  client_version TEXT,
  ip TEXT
);
```

### configs

```sql
CREATE TABLE configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  license_id INTEGER REFERENCES licenses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  system_prompt TEXT NOT NULL,
  model TEXT DEFAULT 'gpt-4',
  temperature NUMERIC DEFAULT 1.0,
  top_p NUMERIC DEFAULT 1.0,
  max_output_tokens INTEGER,
  reasoning_effort TEXT,
  openai_api_key TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

## Security Best Practices

### Protect PEPPER Secret

- ❌ Never commit to Git
- ❌ Never share publicly
- ❌ Don't reuse across environments
- ✅ Generate unique per deployment
- ✅ Store only in Railway variables

### Database Security

- ✅ Use strong passwords (Railway auto-generates)
- ✅ Enable SSL (required by Railway)
- ✅ Regular backups (Railway auto-backs up daily)

### API Keys

- ❌ Never expose in logs or responses
- ✅ Store in database only
- ✅ Rotate periodically (every 90 days)
- ✅ Monitor usage via OpenAI dashboard

### License Keys

- ✅ Use strong, random keys (20+ characters)
- ✅ Store as HMAC hashes in database
- ✅ Track active sessions for anomaly detection
- ✅ Revoke compromised licenses immediately

---

## Monitoring

### Setup Healthcheck

Use external monitoring (UptimeRobot, Pingdom, etc.):

**URL:** `https://your-gateway.railway.app/healthz`

**Alert on:**
- HTTP status ≠ 200
- `"ok": false`
- `"db": false`
- Response time >2 seconds

### Railway Monitoring

View in dashboard:
- **Metrics** - CPU, Memory, Network graphs
- **Logs** - Real-time application logs
- **Deployments** - History and status

---

## Backup and Recovery

### Automatic Backups

Railway provides:
- Daily automated backups (last 7 days)
- Point-in-time recovery (up to 7 days)

### Manual Backup

```bash
# Export database
railway run pg_dump -Fc -f backup_$(date +%Y%m%d).dump

# Restore from backup
railway run pg_restore -d railway backup_20241106.dump
```

### Backup License Data

```sql
-- Export licenses
COPY licenses TO '/tmp/licenses_backup.csv' CSV HEADER;

-- Export configs (careful: contains API keys)
COPY configs TO '/tmp/configs_backup.csv' CSV HEADER;
```

---

## Scaling

### When to Scale

Consider upgrading when:
- >50 concurrent sessions
- Slow AI response times
- Database query timeouts
- Memory >80% usage

### How to Scale

**Vertical Scaling:**
1. Gateway service → Settings → Resource Limits
2. Increase Memory/CPU allocation

**Database Scaling:**
1. Monitor storage usage
2. Upgrade plan when >80% full
3. Consider read replicas for heavy loads

---

## Next Steps

After successful deployment:

- ✅ Test all endpoints
- ✅ Create test license
- ✅ Setup monitoring
- ✅ Document credentials securely
- ✅ Deploy desktop app (see [DEPLOYMENT.md](./DEPLOYMENT.md))

---

## Support

**Related Documentation:**
- [Main README](./README.md) - Project overview
- [Desktop Deployment](./DEPLOYMENT.md) - Client setup

**Platform Documentation:**
- [Railway Documentation](https://docs.railway.app)
- [PostgreSQL Documentation](https://postgresql.org/docs)
- [OpenAI API Reference](https://platform.openai.com/docs)

---

## Project Note

This gateway setup is based on the original 2023 configuration. Before deploying today, review model selections, provider settings, and any automation nodes tied to older integrations.

---

**Your gateway server is now ready to power AI automation!**
