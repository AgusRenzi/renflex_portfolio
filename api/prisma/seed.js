// Datos de ejemplo. Correr con: npm run db:seed
// Los precios son de muestra: ajustalos desde /admin.
import { prisma } from '../src/lib/prisma.js';

// [modelo, precio base de la capacidad menor, capacidades]
// Cada capacidad siguiente suma STEP[tipo] dólares.
const STEP = { IPHONE: 30, MACBOOK: 80, IPAD: 50, PLAYSTATION: 0 };

const models = {
  IPHONE: [
    ['iPhone 11', 130, ['64 GB', '128 GB', '256 GB']],
    ['iPhone 11 Pro', 160, ['64 GB', '256 GB', '512 GB']],
    ['iPhone 11 Pro Max', 190, ['64 GB', '256 GB', '512 GB']],
    ['iPhone 12 mini', 150, ['64 GB', '128 GB', '256 GB']],
    ['iPhone 12', 180, ['64 GB', '128 GB', '256 GB']],
    ['iPhone 12 Pro', 230, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 12 Pro Max', 270, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 13 mini', 210, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 13', 250, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 13 Pro', 320, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPhone 13 Pro Max', 370, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPhone 14', 300, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 14 Plus', 340, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 14 Pro', 420, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPhone 14 Pro Max', 480, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPhone 15', 400, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 15 Plus', 440, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 15 Pro', 530, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPhone 15 Pro Max', 600, ['256 GB', '512 GB', '1 TB']],
    ['iPhone 16e', 400, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 16', 500, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 16 Plus', 550, ['128 GB', '256 GB', '512 GB']],
    ['iPhone 16 Pro', 680, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPhone 16 Pro Max', 760, ['256 GB', '512 GB', '1 TB']],
    ['iPhone 17', 650, ['256 GB', '512 GB']],
    ['iPhone Air', 720, ['256 GB', '512 GB', '1 TB']],
    ['iPhone 17 Pro', 850, ['256 GB', '512 GB', '1 TB']],
    ['iPhone 17 Pro Max', 950, ['256 GB', '512 GB', '1 TB', '2 TB']],
  ],
  MACBOOK: [
    ['MacBook Air M1 13"', 450, ['256 GB', '512 GB']],
    ['MacBook Air M2 13"', 600, ['256 GB', '512 GB', '1 TB']],
    ['MacBook Air M2 15"', 700, ['256 GB', '512 GB', '1 TB']],
    ['MacBook Air M3 13"', 750, ['256 GB', '512 GB', '1 TB']],
    ['MacBook Air M3 15"', 850, ['256 GB', '512 GB', '1 TB']],
  ],
  IPAD: [
    ['iPad Air M1 (5.ª gen)', 300, ['64 GB', '256 GB']],
    ['iPad Air M2 11"', 400, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPad Air M2 13"', 500, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPad Air M3 11"', 470, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPad Air M3 13"', 570, ['128 GB', '256 GB', '512 GB', '1 TB']],
    ['iPad Pro M1 11"', 420, ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB']],
    ['iPad Pro M1 12.9"', 520, ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB']],
    ['iPad Pro M2 11"', 520, ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB']],
    ['iPad Pro M2 12.9"', 640, ['128 GB', '256 GB', '512 GB', '1 TB', '2 TB']],
    ['iPad Pro M4 11"', 700, ['256 GB', '512 GB', '1 TB', '2 TB']],
    ['iPad Pro M4 13"', 850, ['256 GB', '512 GB', '1 TB', '2 TB']],
  ],
  PLAYSTATION: [
    ['PS5 (lectora)', 330, ['825 GB']],
    ['PS5 Digital', 290, ['825 GB']],
    ['PS5 Slim (lectora)', 380, ['1 TB']],
    ['PS5 Slim Digital', 340, ['1 TB']],
  ],
};

// Productos de ejemplo (fotos en web/public/fotos).
const stock = [
  { name: 'iPhone 18 Pro', category: 'iphone', condition: 'NEW', capacity: '256 GB', color: 'Violeta, burdeos o plata', note: 'Sellado', priceUsd: 1480, stock: 3, featured: true, imageUrl: '/fotos/iphone-18-pro-sellado.webp' },
  { name: 'iPhone 17 Pro', category: 'iphone', condition: 'NEW', capacity: '256 GB', color: 'Azul, plata o naranja', note: 'Sellado', priceUsd: 1300, stock: 3, featured: true, imageUrl: '/fotos/iphone-17-pro-sellado.webp' },
  { name: 'iPhone 17 Pro Max', category: 'iphone', condition: 'USED', capacity: '256 GB', color: 'Plata', batteryHealth: 98, priceUsd: 1250, stock: 1, featured: true, imageUrl: '/fotos/iphone-17-pro-max-blanco.webp' },
  { name: 'iPhone 17 Pro', category: 'iphone', condition: 'USED', capacity: '256 GB', color: 'Plata', batteryHealth: 92, priceUsd: 1160, stock: 1, featured: true, imageUrl: '/fotos/iphone-17-pro-blanco.webp' },
  { name: 'iPhone 17', category: 'iphone', condition: 'USED', capacity: '256 GB', color: 'Lavanda', batteryHealth: 100, note: 'Garantía Apple hasta mayo 2027', priceUsd: 920, stock: 1, featured: true, imageUrl: '/fotos/iphone-17-lavanda.webp' },
  { name: 'iPhone 16 Pro', category: 'iphone', condition: 'USED', capacity: '128 GB', color: 'Titanio desierto', batteryHealth: 85, priceUsd: 780, stock: 1, featured: true, imageUrl: '/fotos/iphone-16-pro-desierto.webp' },
  { name: 'iPhone 16', category: 'iphone', condition: 'USED', capacity: '128 GB', batteryHealth: 90, note: 'Consultá colores', priceUsd: 680, stock: 1, featured: true, imageUrl: '/fotos/iphone-16-colores.webp' },
  { name: 'PS5 Slim Digital', category: 'consolas', condition: 'NEW', capacity: '1 TB', color: 'Blanco', note: 'Sellada', priceUsd: 560, stock: 1, featured: true, imageUrl: '/fotos/ps5-slim-digital.webp' },
];

const products = stock;

const categories = [
  ['iPhone', 'iphone'],
  ['Mac', 'mac'],
  ['iPad', 'ipad'],
  ['AirPods', 'airpods'],
  ['Apple Watch', 'watch'],
  ['Accesorios', 'accesorios'],
  ['PlayStation y consolas', 'consolas'],
  ['Notebooks', 'notebooks'],
  ['Otros celulares', 'celulares'],
];

async function main() {
  // Modelos y precios: upsert para poder re-correr el seed sin duplicar
  for (const [deviceType, list] of Object.entries(models)) {
    for (const [i, [name, base, capacities]] of list.entries()) {
      const model = await prisma.tradeModel.upsert({
        where: { name },
        update: { deviceType, sortOrder: i },
        create: { name, deviceType, sortOrder: i },
      });
      for (const [j, capacity] of capacities.entries()) {
        const basePriceUsd = base + j * STEP[deviceType];
        await prisma.tradePrice.upsert({
          where: { modelId_capacity: { modelId: model.id, capacity } },
          update: {},
          create: { modelId: model.id, capacity, basePriceUsd },
        });
      }
    }
  }

  for (const [i, [name, slug]] of categories.entries()) {
    await prisma.category.upsert({ where: { slug }, update: {}, create: { name, slug, sortOrder: i + 1 } });
  }

  // Productos con su stock como unidades. El costo queda vacío: se carga
  // desde el panel (Stock) o entrando el equipo con una compra.
  if ((await prisma.product.count()) === 0) {
    const ids = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.slug, c.id]));
    for (const { category, stock: qty, ...p } of products) {
      await prisma.product.create({
        data: { ...p, categoryId: ids[category], stock: qty, units: { create: Array.from({ length: qty }, () => ({})) } },
      });
    }
  }

  const counts = await Promise.all([prisma.tradeModel.count(), prisma.tradePrice.count(), prisma.category.count(), prisma.product.count(), prisma.unit.count()]);
  console.log(`Seed listo: ${counts[0]} modelos, ${counts[1]} precios, ${counts[2]} categorías, ${counts[3]} productos, ${counts[4]} unidades`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
