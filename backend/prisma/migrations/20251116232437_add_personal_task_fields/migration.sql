-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_personal_tasks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "content" TEXT,
    "dueDate" DATETIME,
    "reminderAt" DATETIME,
    "category" TEXT NOT NULL DEFAULT 'task',
    "priority" TEXT NOT NULL DEFAULT 'medium',
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "personal_tasks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_personal_tasks" ("completed", "content", "createdAt", "dueDate", "id", "title", "updatedAt", "userId") SELECT "completed", "content", "createdAt", "dueDate", "id", "title", "updatedAt", "userId" FROM "personal_tasks";
DROP TABLE "personal_tasks";
ALTER TABLE "new_personal_tasks" RENAME TO "personal_tasks";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
