-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_tasks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "creatorId" TEXT NOT NULL,
    "assigneeId" TEXT,
    "assigneeType" TEXT,
    "departmentId" TEXT,
    "amount" REAL,
    "approvalType" TEXT NOT NULL,
    "approvalTemplateId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "requiresResubmission" BOOLEAN NOT NULL DEFAULT false,
    "rejectionReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "tasks_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "tasks_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "tasks_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "departments" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "tasks_approvalTemplateId_fkey" FOREIGN KEY ("approvalTemplateId") REFERENCES "approval_templates" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_tasks" ("amount", "approvalTemplateId", "approvalType", "assigneeId", "assigneeType", "createdAt", "creatorId", "departmentId", "description", "id", "status", "title", "updatedAt") SELECT "amount", "approvalTemplateId", "approvalType", "assigneeId", "assigneeType", "createdAt", "creatorId", "departmentId", "description", "id", "status", "title", "updatedAt" FROM "tasks";
DROP TABLE "tasks";
ALTER TABLE "new_tasks" RENAME TO "tasks";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
