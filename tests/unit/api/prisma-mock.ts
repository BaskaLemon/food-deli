// A typed-enough stand-in for the Prisma client. Each test sets the return values it needs.
export const prismaMock = {
  users: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
  dishes: {
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  },
  categories: { findMany: jest.fn(), createMany: jest.fn(), delete: jest.fn() },
  food_orders: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
  food_order_items: { deleteMany: jest.fn() },
};

export const resetPrismaMock = () => {
  for (const model of Object.values(prismaMock)) {
    for (const fn of Object.values(model)) (fn as jest.Mock).mockReset();
  }
};
