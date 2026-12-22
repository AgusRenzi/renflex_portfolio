// Une las ventas viejas (cargadas solo con nombre) a una ficha de cliente:
// usa la que tenga el mismo nombre o teléfono, o crea una nueva.
// Se puede correr varias veces: solo toca ventas sin cliente.
//   npm run customers:link
import { prisma } from '../src/lib/prisma.js';
import { resolveCustomer } from '../src/services/customerService.js';

const sales = await prisma.sale.findMany({
  where: { customerId: null, customerName: { not: null } },
  orderBy: [{ date: 'asc' }, { id: 'asc' }],
  select: { id: true, customerName: true, customerPhone: true },
});
let linked = 0;
for (const s of sales) {
  if (!s.customerName.trim()) continue;
  const customerId = await resolveCustomer(prisma, { customerName: s.customerName, customerPhone: s.customerPhone });
  await prisma.sale.update({ where: { id: s.id }, data: { customerId } });
  linked += 1;
}
console.log(`${linked} venta${linked === 1 ? '' : 's'} unida${linked === 1 ? '' : 's'} a su cliente.`);
await prisma.$disconnect();
