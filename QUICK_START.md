# Quick Start Guide - Testing Documents Feature

## 🚀 Quick Steps

### 1. Start Backend (Terminal 1)

```bash
cd backend
npm run seed          # Seed database with MOM document type
npm run dev           # Start backend server (http://localhost:3001)
```

**Expected Output:**
```
Server running on port 3001
✅ Seed completed successfully!
```

### 2. Start Frontend (Terminal 2)

```bash
cd frontend
npm run dev           # Start frontend (http://localhost:5173)
```

**Expected Output:**
```
  VITE v5.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

### 3. Test in Browser

1. **Open**: `http://localhost:5173`
2. **Login**:
   - Email: `admin@example.com`
   - Password: `password`
3. **Navigate**: Click **"Documents"** (📄) in sidebar
4. **Select Project**: Choose a project from sidebar
5. **Create Folder**: Click **"+ New Folder"**
   - Name: `Marketing`
   - Description: `Marketing department documents`
   - Click **"Create Folder"**

### 4. Verify It Works

✅ You should see:
- Documents page loads
- Folder creation form appears
- New folder appears in the list
- Folder shows document count (0)

---

## 🔍 Troubleshooting

### Backend won't start?
```bash
cd backend
npm install              # Install dependencies
npm run prisma:generate  # Generate Prisma client
```

### Frontend won't start?
```bash
cd frontend
npm install              # Install dependencies
```

### Can't see Documents menu?
- Refresh the page
- Check browser console for errors
- Verify you're logged in

### API errors?
- Check backend is running on port 3001
- Check `VITE_API_URL` in `frontend/.env` is `http://localhost:3001`
- Check browser DevTools Network tab

---

## 📋 Test Checklist

- [ ] Backend starts without errors
- [ ] Seed script runs successfully
- [ ] Frontend starts without errors
- [ ] Can login to application
- [ ] Documents menu item visible
- [ ] Can navigate to Documents page
- [ ] Can create a folder
- [ ] Folder appears in list

---

## 🎯 What's Next?

After testing the basic folder creation, we'll implement:
1. MOM document creation form
2. Agenda items with action items
3. Task creation from action items
4. MOM detail view

