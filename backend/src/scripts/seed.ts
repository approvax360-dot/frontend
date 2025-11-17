import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Simple authentication - passwords stored as plaintext

async function main() {
  console.log('🌱 Starting database seed...');

// Clear existing data - HARD RESET
console.log('🧹 Clearing all existing data (hard reset)...');
  // Prisma client uses camelCase: TaskActivity -> taskActivity
  // TypeScript may not recognize it immediately after generation, but it exists at runtime
  await (prisma as any).taskActivity.deleteMany();
  await prisma.taskApprover.deleteMany();
  await prisma.taskNode.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.checklistItem.deleteMany();
  await prisma.task.deleteMany();
  await prisma.approvalTemplateStage.deleteMany();
  await prisma.approvalTemplate.deleteMany();
  await prisma.personalTask.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();
  await prisma.flag.deleteMany(); // Clear flags
  console.log('✅ All data cleared');

  // Create Departments
  console.log('Creating departments...');
  const operationsDept = await prisma.department.create({
    data: {
      name: 'Operations',
    },
  });

  const accountsDept = await prisma.department.create({
    data: {
      name: 'Accounts',
    },
  });

  const financeDept = await prisma.department.create({
    data: {
      name: 'Finance',
    },
  });

  // Create Flags
  console.log('Creating flags...');
  // MongoDB doesn't support skipDuplicates in createMany, so we use upsert instead
  const flagData = [
    { name: 'HIGH', color: '#ef4444', order: 1 }, // Red
    { name: 'BLOCKED', color: '#dc2626', order: 2 }, // Dark red
    { name: 'CLIENT_WAIT', color: '#f59e0b', order: 3 }, // Amber
    { name: 'INTERNAL_WAIT', color: '#3b82f6', order: 4 }, // Blue
  ];
  
  for (const flag of flagData) {
    await prisma.flag.upsert({
      where: { name: flag.name },
      update: flag,
      create: flag,
    });
  }
  console.log('✅ Flags created');

  // Create Users
  console.log('Creating users...');
  const admin = await prisma.user.create({
    data: {
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'password', // Plaintext password
      role: 'admin',
      active: true,
    },
  });

  const creator = await prisma.user.create({
    data: {
      name: 'Task Creator',
      email: 'creator@example.com',
      password: 'password', // Plaintext for prototype
      role: 'creator',
      departmentId: operationsDept.id,
      active: true,
    },
  });

  const hod = await prisma.user.create({
    data: {
      name: 'Head of Department',
      email: 'hod@example.com',
      password: 'password', // Plaintext for prototype
      role: 'hod',
      departmentId: accountsDept.id,
      active: true,
    },
  });

  const cfo = await prisma.user.create({
    data: {
      name: 'Chief Financial Officer',
      email: 'cfo@example.com',
      password: 'password', // Plaintext for prototype
      role: 'cfo',
      departmentId: financeDept.id,
      active: true,
    },
  });

  const assignee = await prisma.user.create({
    data: {
      name: 'Task Assignee',
      email: 'assignee@example.com',
      password: 'password', // Plaintext for prototype
      role: 'assignee',
      departmentId: operationsDept.id,
      active: true,
    },
  });

  // Additional test users
  const assignee2 = await prisma.user.create({
    data: {
      name: 'John Doe',
      email: 'john@example.com',
      password: 'password',
      role: 'assignee',
      departmentId: accountsDept.id,
      active: true,
    },
  });

  const assignee3 = await prisma.user.create({
    data: {
      name: 'Jane Smith',
      email: 'jane@example.com',
      password: 'password',
      role: 'assignee',
      departmentId: financeDept.id,
      active: true,
    },
  });

  const director = await prisma.user.create({
    data: {
      name: 'Director',
      email: 'director@example.com',
      password: 'password',
      role: 'director',
      active: true,
    },
  });

  console.log('✅ Created all test users');

  // Create Approval Templates
  console.log('Creating approval templates...');

  // Template 1: Vendor Bill Approval for Accounts (amount >= 100000)
  const vendorBillTemplate = await prisma.approvalTemplate.create({
    data: {
      name: 'Vendor Bill Approval',
      conditionJson: JSON.stringify({
        department: 'Accounts',
        amount_min: 100000,
      }),
      isActive: true,
      stages: {
        create: [
          {
            levelOrder: 1,
            approverType: 'dynamic_role',
            approverValue: 'HOD',
            conditionJson: '{}',
          },
          {
            levelOrder: 2,
            approverType: 'dynamic_role',
            approverValue: 'CFO',
            conditionJson: '{}',
          },
        ],
      },
    },
  });

  // Template 2: General Expense Approval (amount >= 50000)
  const expenseTemplate = await prisma.approvalTemplate.create({
    data: {
      name: 'General Expense Approval',
      conditionJson: JSON.stringify({
        amount_min: 50000,
      }),
      isActive: true,
      stages: {
        create: [
          {
            levelOrder: 1,
            approverType: 'dynamic_role',
            approverValue: 'HOD',
            conditionJson: '{}',
          },
        ],
      },
    },
  });

  console.log('✅ Seed completed successfully!');
  console.log('\n📋 Test Users Created (all passwords: "password"):');
  console.log('  👤 Admin:');
  console.log('     - admin@example.com (Admin User)');
  console.log('  👤 Creators:');
  console.log('     - creator@example.com (Task Creator)');
  console.log('  👤 Approvers:');
  console.log('     - hod@example.com (Head of Department)');
  console.log('     - cfo@example.com (Chief Financial Officer)');
  console.log('     - director@example.com (Director)');
  console.log('  👤 Assignees:');
  console.log('     - assignee@example.com (Task Assignee)');
  console.log('     - john@example.com (John Doe)');
  console.log('     - jane@example.com (Jane Smith)');
  console.log('\n📋 Seeded Templates:');
  console.log(`  - ${vendorBillTemplate.name} (Accounts, amount >= 100000)`);
  console.log(`  - ${expenseTemplate.name} (amount >= 50000)`);
  console.log('\n✨ All users have password: "password"');
}

// Export main function so it can be called from API endpoint
export { main };

// Only run if called directly (not when imported)
if (require.main === module) {
main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
}
