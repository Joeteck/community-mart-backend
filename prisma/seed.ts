import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const superAdmin = await prisma.user.upsert({
    where: { phone: '+2348000000000' },
    update: {},
    create: {
      phone: '+2348000000000',
      name: 'Super Admin',
      role: Role.SUPER_ADMIN,
    },
  });

  const groceries = await prisma.category.upsert({
    where: { id: 'seed-cat-groceries' },
    update: {},
    create: {
      id: 'seed-cat-groceries',
      name: 'Groceries',
      sortOrder: 1,
    },
  });

  const drinks = await prisma.category.upsert({
    where: { id: 'seed-cat-drinks' },
    update: {},
    create: {
      id: 'seed-cat-drinks',
      name: 'Drinks',
      sortOrder: 2,
    },
  });

  await prisma.product.createMany({
    data: [
      {
        categoryId: groceries.id,
        name: 'Rice (50kg bag)',
        unit: 'bag',
        price: 75000,
        stock: 20,
        lowStockAt: 5,
      },
      {
        categoryId: groceries.id,
        name: 'Beans (Derica)',
        unit: 'derica',
        price: 1200,
        stock: 50,
        lowStockAt: 10,
      },
      {
        categoryId: drinks.id,
        name: 'Bottled Water (Bottle)',
        unit: 'bottle',
        price: 200,
        stock: 200,
        lowStockAt: 30,
      },
    ],
    skipDuplicates: true,
  });

  console.log('Seed complete. Super admin:', superAdmin.phone);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
