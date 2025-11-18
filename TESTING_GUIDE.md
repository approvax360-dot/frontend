# Testing Document System on Localhost

## Prerequisites

1. **MongoDB Database**: Make sure you have MongoDB running locally or a connection string to a remote MongoDB instance
2. **Node.js**: Ensure Node.js is installed (v16+ recommended)
3. **Environment Variables**: Set up `.env` files for both backend and frontend

---

## Step 1: Backend Setup

### 1.1 Navigate to Backend Directory
```bash
cd backend
```

### 1.2 Install Dependencies (if not already done)
```bash
npm install
```

### 1.3 Set Up Environment Variables

Create or update `backend/.env` file:
```env
DATABASE_URL="mongodb://localhost:27017/taskflow"
# OR for MongoDB Atlas:
# DATABASE_URL="mongodb+srv://username:password@cluster.mongodb.net/taskflow"

PORT=3001
JWT_SECRET="your-secret-key-here"
NODE_ENV=development
```

### 1.4 Generate Prisma Client
```bash
npm run prisma:generate
```

### 1.5 Seed the Database (Creates MOM Document Type)
```bash
npm run seed
```

This will:
- Clear existing data (hard reset)
- Create test users (all passwords: "password")
- Create departments
- Create flags
- Create approval templates
- **Create MOM Document Type and Template** ✨

### 1.6 Start Backend Server
```bash
npm run dev
```

The backend should start on `http://localhost:3001`

**Verify Backend is Running:**
- Open browser: `http://localhost:3001/health`
- Should see: `{"status":"OK","timestamp":"..."}`

---

## Step 2: Frontend Setup

### 2.1 Navigate to Frontend Directory
```bash
cd frontend
```

### 2.2 Install Dependencies (if not already done)
```bash
npm install
```

### 2.3 Set Up Environment Variables

Create or update `frontend/.env` file:
```env
VITE_API_URL=http://localhost:3001
```

### 2.4 Start Frontend Development Server
```bash
npm run dev
```

The frontend should start on `http://localhost:5173` (or another port if 5173 is busy)

---

## Step 3: Testing the Document System

### 3.1 Login to the Application

1. Open browser: `http://localhost:5173`
2. Login with test credentials:
   - **Email**: `admin@example.com`
   - **Password**: `password`

   OR any other test user from the seed:
   - `creator@example.com`
   - `hod@example.com`
   - `assignee@example.com`
   - etc. (all passwords: "password")

### 3.2 Navigate to Documents

1. Click on **"Documents"** in the sidebar (📄 icon)
2. You should see the Documents page

### 3.3 Select a Project

1. In the sidebar, select a project (or create one if none exists)
2. The Documents page should show folders for that project

### 3.4 Create a Folder

1. Click **"+ New Folder"** button
2. Enter folder details:
   - **Name**: `Marketing` (or any department name)
   - **Description**: `Marketing department documents` (optional)
3. Click **"Create Folder"**
4. The folder should appear in the list

### 3.5 Test API Endpoints (Optional - Using Postman/Thunder Client)

#### Get Folders for a Project
```http
GET http://localhost:3001/api/documents/folders/project/{projectId}
Authorization: Bearer {your-jwt-token}
```

#### Create a Folder
```http
POST http://localhost:3001/api/documents/folders
Authorization: Bearer {your-jwt-token}
Content-Type: application/json

{
  "projectId": "your-project-id",
  "name": "Sales",
  "description": "Sales department folder"
}
```

#### Get Folder by ID
```http
GET http://localhost:3001/api/documents/folders/{folderId}
Authorization: Bearer {your-jwt-token}
```

---

## Step 4: Verify Database

### 4.1 Check MongoDB

Connect to your MongoDB database and verify:

```javascript
// In MongoDB shell or Compass
use taskflow

// Check Document Types
db.document_types.find()

// Should see:
// {
//   _id: "...",
//   name: "MOM",
//   displayName: "Minutes of Meeting",
//   icon: "📄",
//   ...
// }

// Check Document Templates
db.document_templates.find()

// Check Folders (after creating one)
db.document_folders.find()
```

---

## Troubleshooting

### Backend Issues

**Problem**: `Error: Cannot find module '@prisma/client'`
**Solution**: Run `npm run prisma:generate` in backend directory

**Problem**: `MongoDB connection error`
**Solution**: 
- Check `DATABASE_URL` in `.env`
- Ensure MongoDB is running
- Test connection: `mongosh "your-connection-string"`

**Problem**: `Port 3001 already in use`
**Solution**: Change `PORT` in `.env` or kill the process using port 3001

### Frontend Issues

**Problem**: `Failed to fetch` errors
**Solution**: 
- Check `VITE_API_URL` in `frontend/.env`
- Ensure backend is running on the correct port
- Check CORS settings (should be configured to allow localhost)

**Problem**: `Cannot find module` errors
**Solution**: Run `npm install` in frontend directory

### Database Issues

**Problem**: Seed script fails
**Solution**: 
- Check MongoDB connection
- Ensure database is accessible
- Check for duplicate unique constraints

---

## What's Working Now

✅ **Backend**:
- Document folder CRUD operations
- Document type and template system
- MOM document type seeded
- API routes registered

✅ **Frontend**:
- Documents page with folder listing
- Folder creation UI
- Sidebar menu item
- Project selection integration

## What's Next (To Be Implemented)

⏳ **MOM Creation Form**:
- Meeting information form
- Participants management
- Agenda items with action items
- Summary and notes sections
- Task creation from action items

⏳ **MOM Detail View**:
- View complete MOM document
- Edit MOM
- Approval workflow
- Task links from action items

---

## Quick Test Checklist

- [ ] Backend server starts without errors
- [ ] Database seed completes successfully
- [ ] Frontend server starts without errors
- [ ] Can login to application
- [ ] Documents menu item appears in sidebar
- [ ] Can navigate to Documents page
- [ ] Can select a project
- [ ] Can create a folder
- [ ] Folder appears in the list
- [ ] Can click on folder (navigates to folder detail - to be implemented)

---

## Need Help?

If you encounter any issues:
1. Check the console logs (both backend and frontend)
2. Check browser DevTools Network tab for API errors
3. Verify environment variables are set correctly
4. Ensure MongoDB is accessible
5. Check that Prisma client is generated

