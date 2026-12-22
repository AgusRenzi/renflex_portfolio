import { prisma } from '../lib/prisma.js';
import { quoteRules as defaults } from '../config/quoteRules.js';

const KEY = 'quoteRules';

// Las reglas viven en la base (se editan desde el panel). Si nunca se
// guardaron, se usan las de config/quoteRules.js.
export async function getQuoteRules() {
  const row = await prisma.setting.findUnique({ where: { key: KEY } });
  return row ? row.value : defaults;
}

export async function saveQuoteRules(rules) {
  const row = await prisma.setting.upsert({
    where: { key: KEY },
    update: { value: rules },
    create: { key: KEY, value: rules },
  });
  return row.value;
}

export async function resetQuoteRules() {
  await prisma.setting.deleteMany({ where: { key: KEY } });
  return defaults;
}
