import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
for (const [id, name] of [['general', 'General'], ['web', 'Web']]) await db.room.upsert({ where: { id }, create: { id, name }, update: { name } });
await db.$disconnect();
