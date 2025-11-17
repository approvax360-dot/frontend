# TaskFlow Diagnostic Report
**Generated:** 2024-01-XX  
**Commit:** `30cf932` (backend/frontend monorepo)

## Executive Summary

This report diagnoses failures in creating/updating tasks, editing users, and saving data on the live deployment. All analysis is **read-only** with no destructive changes applied.

### Root Cause Probability Assessment

| Issue | Probability | Evidence |
|-------|------------|----------|
| **DB Connection/Adapter Mismatch** | **HIGH** | MongoDB configured, but connection string may be missing/invalid |
| **Date Serialization Errors** | **HIGH** | Recent fixes for "Invalid time value" suggest ongoing date handling issues |
| **Rate Limiting** | **MEDIUM** | Rate limits configured (200 req/min), may be too restrictive for bulk operations |
| **CORS Configuration** | **LOW** | CORS allows all origins (`origin: true`), should not block requests |
| **Authentication Token Issues** | **MEDIUM** | Simple token system (base64), no expiration, may cause stale token issues |
| **API Contract Mismatch** | **MEDIUM** | Frontend/backend date serialization differences identified |
| **Error Handling** | **MEDIUM** | Generic error messages may hide root causes |

---

## 1. Basic Metadata & Snapshot

### Current Commit Hashes
- **Backend/Frontend (Monorepo):** `30cf932`
- **Last Commit Message:** "Fix Invalid time value error: Add date validation and proper serialization"

### Deployment Information
- **Frontend:** Vercel (URL pattern: `*.vercel.app`)
- **Backend:** Render (URL: `https://taskflow-backend-wffe.onrender.com`)
- **Database:** MongoDB (via Prisma)

### Package Versions
- **Prisma:** `^6.19.0`
- **Express:** `^4.18.2`
- **Node:** (check via `node -v` in deployment)
- **TypeScript:** `^5.1.6`

---

## 2. Database Configuration Analysis

### Expected Database Type
**EXPECTED_DB=mongodb**

### Evidence
```prisma
// backend/prisma/schema.prisma
datasource db {
  provider = "mongodb"
  url      = env("DATABASE_URL")
}
```

### Database Connection Code
```typescript
// backend/src/database.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});
```

### Environment Variables Expected
- `DATABASE_URL` - MongoDB connection string (required)
- `PORT` - Server port (defaults to 3001)
- `NODE_ENV` - Environment mode
- `RATE_LIMIT_WINDOW_MS` - Rate limit window (defaults to 60000)
- `RATE_LIMIT_MAX_REQUESTS` - Max requests per window (defaults to 200)

### Potential Issues
1. **Missing DATABASE_URL** in Render environment variables
2. **Invalid MongoDB connection string format**
3. **MongoDB Atlas IP whitelist** may not include Render IPs
4. **MongoDB credentials** may be expired or incorrect

---

## 3. API Contract Verification

### Frontend API Client
```typescript
// frontend/src/services/api.ts
const API_BASE_URL = import.meta.env.VITE_API_URL || 
  (import.meta.env.MODE === 'development' 
    ? 'http://localhost:3001/api' 
    : 'https://taskflow-backend-wffe.onrender.com/api');
```

### Backend Base URL
- **Production:** `https://taskflow-backend-wffe.onrender.com/api`
- **Development:** `http://localhost:3001/api`

### Task Creation API Contract

**Frontend Request:**
```typescript
POST /api/tasks
Headers: {
  Authorization: "Bearer <base64-encoded-user-id>",
  Content-Type: "application/json"
}
Body: {
  title: string,
  description?: string,
  assigneeId?: string,
  assigneeType?: string,
  departmentId?: string,
  amount?: number,
  approvalType: "360" | "specific" | "predefined",
  approvalTemplateId?: string,
  manualApprovers?: Array<{ levelOrder: number, approverUserId: string }>
}
```

**Backend Handler:**
```typescript
// backend/src/controllers/taskController.ts:10-75
export const createTask = async (req: AuthRequest, res: Response): Promise<void> => {
  // Validates: title, approvalType
  // Creates task with Prisma
  // Returns 201 with task object
  // Returns 500 with generic error on failure
}
```

### User Update API Contract

**Frontend Request:**
```typescript
PUT /api/users/:id
Headers: {
  Authorization: "Bearer <token>",
  Content-Type: "application/json"
}
Body: {
  name?: string,
  email?: string,
  role?: string,
  departmentId?: string,
  active?: boolean,
  password?: string
}
```

**Backend Handler:**
```typescript
// backend/src/controllers/userController.ts:118-153
export const updateUser = async (req: AuthRequest, res: Response): Promise<void> => {
  // Updates user with Prisma
  // Returns 200 with updated user
  // Returns 500 with generic error on failure
}
```

### Identified Issues

1. **Generic Error Messages:** Backend returns `{ error: 'Failed to create task' }` without details
2. **Date Serialization:** Recent fixes suggest dates may be serialized incorrectly
3. **Missing Error Details:** Frontend may not surface specific Prisma errors

---

## 4. Authentication & Token Flow

### Token System
- **Type:** Simple base64-encoded user ID (NOT JWT)
- **Storage:** `localStorage.getItem('token')`
- **No Expiration:** Tokens never expire
- **Verification:** `GET /api/auth/verify` endpoint exists

### Token Generation
```typescript
// backend/src/controllers/authController.ts
const generateSimpleToken = (userId: string): string => {
  return Buffer.from(userId).toString('base64');
};
```

### Authentication Middleware
```typescript
// backend/src/middleware/auth.ts:14-55
export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  // Extracts Bearer token
  // Decodes base64 to get userId
  // Verifies user exists and is active
  // Sets req.user
}
```

### Potential Issues
1. **No Token Expiration:** Stale tokens may reference deleted users
2. **No Refresh Mechanism:** Users must re-login if token becomes invalid
3. **Token in localStorage:** Vulnerable to XSS (but simpler for prototype)

---

## 5. CORS Configuration

### Current CORS Setup
```typescript
// backend/src/server.ts:59-85
const corsOptions = {
  origin: true, // Allow all origins
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  exposedHeaders: ['Content-Range', 'X-Content-Range'],
  maxAge: 86400,
  preflightContinue: false,
  optionsSuccessStatus: 200,
};
```

### CORS Status
✅ **CORS should NOT be blocking requests** - configuration allows all origins

---

## 6. Rate Limiting Analysis

### Rate Limit Configuration
```typescript
// backend/src/server.ts:97-115
const generalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000'), // 1 minute
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '200'), // 200 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS',
  handler: (req, res) => {
    res.status(429).json({
      error: 'Server is busy. Please wait a moment and try again.',
      code: 'RATE_LIMIT_EXCEEDED',
      retryAfter: Math.ceil(60000 / 1000), // 60 seconds
    });
  },
});
```

### Rate Limit Status
- **Limit:** 200 requests per minute per IP
- **Error Message:** "Server is busy. Please wait a moment and try again."
- **Frontend Handling:** Retries up to 3 times with exponential backoff

### Potential Issues
1. **Shared IP:** Multiple users behind same proxy may hit limit
2. **Bulk Operations:** Creating multiple tasks quickly may trigger limit
3. **No Per-User Rate Limiting:** All requests from same IP count together

---

## 7. Error Handling Analysis

### Backend Error Handling
```typescript
// Generic error responses
catch (error: any) {
  console.error('Create task error:', error);
  res.status(500).json({ error: 'Failed to create task' });
}
```

**Issues:**
- ❌ Error details not returned to client
- ❌ Prisma errors (validation, constraints) are hidden
- ❌ Stack traces only in server logs

### Frontend Error Handling
```typescript
// frontend/src/services/api.ts:87
const serverMessage = error.response.data?.error || 'Server is busy. Please wait a moment and try again.';
```

**Issues:**
- ✅ Shows server error message if available
- ❌ Falls back to generic "Server is busy" message
- ❌ May not display Prisma validation errors

---

## 8. Date Serialization Issues

### Recent Fixes Applied
1. **Backend:** Added ISO string serialization for all dates
2. **Frontend:** Added date validation with `isNaN()` checks
3. **Timeline:** Fixed date sorting and serialization

### Remaining Risks
- Dates may still be null/undefined in some cases
- MongoDB date format may differ from expected
- Timezone issues may cause date parsing failures

---

## 9. Database Query Issues

### MongoDB-Specific Queries
```typescript
// MongoDB doesn't support where in _count
const pendingApproversCount = await prisma.taskApprover.count({
  where: { taskId: task.id, status: 'pending' },
});
```

### Potential Issues
1. **Connection Timeout:** MongoDB Atlas may timeout on slow queries
2. **Index Missing:** Queries without indexes may be slow
3. **Connection Pool Exhaustion:** Too many concurrent connections

---

## 10. Recommended Fixes (DO NOT APPLY)

### Priority 1: Improve Error Messages

**File:** `backend/src/controllers/taskController.ts`

```typescript
// BEFORE
catch (error: any) {
  console.error('Create task error:', error);
  res.status(500).json({ error: 'Failed to create task' });
}

// AFTER
catch (error: any) {
  console.error('Create task error:', error);
  const errorMessage = error.message || 'Failed to create task';
  const errorCode = error.code || 'UNKNOWN_ERROR';
  
  // Return detailed error in development, generic in production
  res.status(500).json({ 
    error: process.env.NODE_ENV === 'development' ? errorMessage : 'Failed to create task',
    code: errorCode,
    details: process.env.NODE_ENV === 'development' ? error.stack : undefined
  });
}
```

### Priority 2: Add Database Health Check

**File:** `backend/src/routes/health.ts` (new file)

```typescript
import { Router } from 'express';
import prisma from '../database';

const router = Router();

router.get('/db', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ 
      status: 'healthy', 
      database: 'mongodb',
      connected: true 
    });
  } catch (error: any) {
    res.status(503).json({ 
      status: 'unhealthy', 
      database: 'mongodb',
      connected: false,
      error: error.message 
    });
  }
});

export default router;
```

### Priority 3: Add Request ID Middleware

**File:** `backend/src/middleware/requestId.ts` (new file)

```typescript
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

export const requestId = (req: Request, res: Response, next: NextFunction) => {
  const id = uuidv4();
  req.id = id;
  res.setHeader('X-Request-Id', id);
  next();
};
```

### Priority 4: Environment Variable Validation

**File:** `backend/src/config/env.ts` (new file)

```typescript
const requiredEnvVars = ['DATABASE_URL'];

export const validateEnv = () => {
  const missing = requiredEnvVars.filter(key => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
};
```

---

## 11. Reproduction Steps

### To Reproduce Task Creation Failure

1. **Login** to production frontend
2. **Navigate** to task creation page
3. **Fill** required fields (title, approvalType)
4. **Submit** form
5. **Observe** error in browser console and network tab

### Expected Network Request
```
POST https://taskflow-backend-wffe.onrender.com/api/tasks
Headers: {
  Authorization: "Bearer <token>",
  Content-Type: "application/json"
}
Body: {
  title: "Test Task",
  approvalType: "360"
}
```

### Expected Response (Success)
```json
{
  "id": "...",
  "title": "Test Task",
  "status": "open",
  "createdAt": "2024-01-XX...",
  ...
}
```

### Expected Response (Failure)
```json
{
  "error": "Failed to create task"
}
```

---

## 12. Action Items

### Immediate (High Priority)
1. ✅ **Verify DATABASE_URL** is set in Render environment variables
2. ✅ **Check MongoDB Atlas** IP whitelist includes Render IPs
3. ✅ **Review Render logs** for database connection errors
4. ✅ **Test database connection** using health check endpoint

### Short-term (Medium Priority)
1. ✅ **Improve error messages** to include Prisma error details
2. ✅ **Add request ID middleware** for log correlation
3. ✅ **Add database health check** endpoint
4. ✅ **Validate environment variables** on startup

### Long-term (Low Priority)
1. ✅ **Implement proper JWT** with expiration
2. ✅ **Add per-user rate limiting**
3. ✅ **Implement error tracking** (Sentry)
4. ✅ **Add API documentation** (Swagger)

---

## 13. Evidence Collection

### Files to Check
- `backend/src/controllers/taskController.ts` - Task creation logic
- `backend/src/controllers/userController.ts` - User update logic
- `backend/src/database.ts` - Database connection
- `backend/src/server.ts` - Server configuration
- `frontend/src/services/api.ts` - API client

### Logs to Review
- Render backend logs (last 200 lines)
- Vercel frontend logs (last 200 lines)
- Browser console errors
- Network HAR files

### Test Endpoints
- `GET /api/health` - Basic health check
- `GET /api/auth/verify` - Token verification
- `GET /api/tasks` - List tasks
- `POST /api/tasks` - Create task (failing)
- `PUT /api/users/:id` - Update user (failing)

---

## 14. Rollback Plan

If fixes cause issues:

1. **Revert commits** using `git revert <commit-hash>`
2. **Restore environment variables** from backup
3. **Rollback Render deployment** to previous version
4. **Clear browser cache** and localStorage

---

## 15. Next Steps

1. **Review this report** with team
2. **Check Render logs** for specific error messages
3. **Verify DATABASE_URL** in Render dashboard
4. **Test database connection** manually
5. **Apply Priority 1 fixes** (improve error messages)
6. **Monitor** after fixes are deployed

---

**Report Status:** ✅ Complete (Read-only analysis)  
**Destructive Changes:** ❌ None applied  
**Ready for Review:** ✅ Yes

