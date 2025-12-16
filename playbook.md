# TaskFlow Diagnostic & Fix Playbook

## Overview
This playbook provides step-by-step instructions to diagnose and fix issues with task creation, user updates, and data saving on the live deployment.

**⚠️ IMPORTANT: All steps are NON-DESTRUCTIVE. No database migrations or destructive changes will be applied.**

---

## Phase 1: Environment Verification (15 minutes)

### Step 1.1: Verify Render Environment Variables

1. **Navigate to Render Dashboard**
   - Go to: https://dashboard.render.com
   - Select your backend service: `taskflow-backend-wffe`

2. **Check Environment Variables**
   - Click on "Environment" tab
   - Verify these variables exist:
     - ✅ `DATABASE_URL` - MongoDB connection string
     - ✅ `NODE_ENV` - Should be `production`
     - ✅ `PORT` - Should be set (or defaults to 3001)
     - ⚠️ `RATE_LIMIT_WINDOW_MS` - Optional (defaults to 60000)
     - ⚠️ `RATE_LIMIT_MAX_REQUESTS` - Optional (defaults to 200)

3. **Verify DATABASE_URL Format**
   - Should start with `mongodb://` or `mongodb+srv://`
   - Should include authentication credentials
   - Should include database name

**If DATABASE_URL is missing or invalid:**
- Add/update it in Render dashboard
- Format: `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<database>?retryWrites=true&w=majority`
- Trigger a manual redeploy after adding

### Step 1.2: Verify MongoDB Atlas Configuration

1. **Check MongoDB Atlas IP Whitelist**
   - Go to: https://cloud.mongodb.com
   - Navigate to: Network Access
   - Ensure Render IPs are whitelisted OR `0.0.0.0/0` is allowed (for testing)

2. **Verify Database User**
   - Navigate to: Database Access
   - Ensure user has read/write permissions
   - Check if password is correct

3. **Test Connection Manually**
   ```bash
   # Using MongoDB Compass or mongo shell
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<database>
   ```

---

## Phase 2: Log Analysis (20 minutes)

### Step 2.1: Review Render Backend Logs

1. **Access Render Logs**
   - Go to Render dashboard → Your service → "Logs" tab
   - Filter by: Last 1 hour
   - Look for:
     - ❌ `ECONNREFUSED` - Database connection refused
     - ❌ `ETIMEDOUT` - Database connection timeout
     - ❌ `unauthorized` - Authentication failed
     - ❌ `PrismaClientInitializationError` - Prisma connection error
     - ❌ `P2002` - Unique constraint violation
     - ❌ `P2025` - Record not found

2. **Capture Error Patterns**
   - Copy full error messages
   - Note timestamps
   - Identify which endpoints are failing

### Step 2.2: Review Vercel Frontend Logs

1. **Access Vercel Logs**
   - Go to Vercel dashboard → Your project → "Deployments" → Latest → "Functions" tab
   - Look for client-side errors

2. **Check Browser Console**
   - Open browser DevTools (F12)
   - Go to Console tab
   - Look for:
     - Network errors (CORS, 500, 401)
     - JavaScript errors
     - "Invalid time value" errors

---

## Phase 3: API Testing (30 minutes)

### Step 3.1: Test Health Endpoint

```bash
# Test basic health
curl https://taskflow-backend-wffe.onrender.com/health

# Expected: {"status":"ok",...}
```

### Step 3.2: Test Database Health (After applying fix)

```bash
# Test database connection
curl https://taskflow-backend-wffe.onrender.com/api/health/db

# Expected: {"status":"healthy","database":"mongodb","connected":true}
```

### Step 3.3: Test Authentication

```bash
# Login
curl -X POST https://taskflow-backend-wffe.onrender.com/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"password"}'

# Save the token from response
TOKEN="<token-from-response>"

# Verify token
curl https://taskflow-backend-wffe.onrender.com/api/auth/verify \
  -H "Authorization: Bearer $TOKEN"
```

### Step 3.4: Test Task Creation

```bash
# Create task
curl -X POST https://taskflow-backend-wffe.onrender.com/api/tasks \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Task",
    "approvalType": "360"
  }'

# Check response:
# Success: 201 with task object
# Failure: 500 with error message
```

### Step 3.5: Test User Update

```bash
# Get user ID first
curl https://taskflow-backend-wffe.onrender.com/api/users \
  -H "Authorization: Bearer $TOKEN"

# Update user (replace :id with actual user ID)
curl -X PUT https://taskflow-backend-wffe.onrender.com/api/users/:id \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "Updated Name"}'
```

---

## Phase 4: Apply Fixes (45 minutes)

### Step 4.1: Apply Error Message Improvements

1. **Review the patch file:** `recommended_fixes.patch`
2. **Apply changes manually** or use:
   ```bash
   git apply recommended_fixes.patch
   ```
3. **Test locally:**
   ```bash
   cd backend
   npm run dev
   # Test task creation with invalid data
   # Verify error messages are detailed
   ```

### Step 4.2: Add Health Check Endpoint

1. **Create file:** `backend/src/routes/health.ts`
   - Copy from `recommended_fixes.patch`

2. **Update:** `backend/src/server.ts`
   - Add health route import and usage

3. **Test:**
   ```bash
   curl http://localhost:3001/api/health/db
   ```

### Step 4.3: Add Environment Validation

1. **Create file:** `backend/src/config/env.ts`
   - Copy from `recommended_fixes.patch`

2. **Update:** `backend/src/server.ts`
   - Add validation on startup

3. **Test:**
   ```bash
   # Remove DATABASE_URL temporarily
   unset DATABASE_URL
   npm run dev
   # Should exit with error message
   ```

### Step 4.4: Commit and Deploy

```bash
# Commit changes
git add .
git commit -m "Improve error handling and add health checks"

# Push to trigger deployment
git push origin main

# Monitor Render deployment
# Wait for deployment to complete
```

---

## Phase 5: Verification (15 minutes)

### Step 5.1: Verify Health Endpoint

```bash
curl https://taskflow-backend-wffe.onrender.com/api/health/db
```

**Expected:** Database connection status

### Step 5.2: Test Task Creation in UI

1. **Login** to production frontend
2. **Navigate** to task creation
3. **Create a test task**
4. **Check:**
   - ✅ Task appears in list
   - ✅ No console errors
   - ✅ Network request succeeds (200/201)

### Step 5.3: Test User Update in UI

1. **Navigate** to admin panel
2. **Edit a user**
3. **Save changes**
4. **Check:**
   - ✅ Changes are saved
   - ✅ No console errors
   - ✅ Network request succeeds (200)

---

## Phase 6: Monitoring (Ongoing)

### Step 6.1: Set Up Error Alerts

1. **Configure Render alerts** (if available)
   - Alert on: 500 errors, database connection failures

2. **Monitor logs** daily for:
   - Database connection errors
   - Rate limit hits
   - Authentication failures

### Step 6.2: Review Error Patterns

1. **Weekly review** of:
   - Most common error codes
   - Failed endpoints
   - User-reported issues

2. **Adjust rate limits** if needed:
   - Increase if legitimate users are hitting limits
   - Decrease if abuse is detected

---

## Troubleshooting Guide

### Issue: "Failed to create task" (500 error)

**Possible Causes:**
1. Database connection issue
2. Missing required fields
3. Validation error

**Steps:**
1. Check Render logs for Prisma errors
2. Verify DATABASE_URL is set
3. Test database connection: `GET /api/health/db`
4. Check request body includes all required fields

### Issue: "Server is busy" (429 error)

**Possible Causes:**
1. Rate limit exceeded
2. Too many concurrent requests

**Steps:**
1. Wait 60 seconds and retry
2. Check rate limit settings in Render
3. Increase `RATE_LIMIT_MAX_REQUESTS` if needed

### Issue: "Invalid time value" error

**Possible Causes:**
1. Date serialization issue
2. Null/undefined dates

**Steps:**
1. Verify recent date fixes are deployed
2. Check browser console for specific date field
3. Review task data for null dates

### Issue: Authentication failures (401)

**Possible Causes:**
1. Invalid token
2. User deleted or inactive
3. Token not sent in request

**Steps:**
1. Check token in localStorage
2. Verify token format (base64)
3. Test token: `GET /api/auth/verify`
4. Re-login if token is invalid

---

## Rollback Plan

If fixes cause issues:

1. **Revert commits:**
   ```bash
   git revert <commit-hash>
   git push origin main
   ```

2. **Restore environment variables** from backup

3. **Rollback Render deployment:**
   - Go to Render dashboard
   - Select previous deployment
   - Click "Rollback"

4. **Clear browser cache:**
   - Clear localStorage
   - Hard refresh (Ctrl+Shift+R)

---

## Success Criteria

✅ **Task creation works** - Tasks can be created and appear in list  
✅ **User updates work** - User changes are saved successfully  
✅ **Error messages are clear** - Users see helpful error messages  
✅ **Database is healthy** - Health check endpoint returns healthy  
✅ **No console errors** - Browser console is clean  
✅ **Logs are clean** - No recurring errors in Render logs  

---

## Next Steps After Fixes

1. **Monitor for 24-48 hours** to ensure stability
2. **Collect user feedback** on error messages
3. **Consider implementing:**
   - Proper JWT with expiration
   - Error tracking (Sentry)
   - API documentation (Swagger)
   - Per-user rate limiting

---

**Last Updated:** 2024-01-XX  
**Status:** Ready for execution  
**Estimated Time:** 2-3 hours total

