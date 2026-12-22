import { prisma } from '../lib/prisma.js';
import { quote } from './quoteService.js';
import { getProduct, isAvailable, productLabel } from './productService.js';

const yesNo = (v) => (v ? 'sí' : 'no');

function describeAnswers(rules, deviceType, a) {
  const lines = [];
  if (a.batteryHealth != null && rules.battery.appliesTo.includes(deviceType)) lines.push(`• Batería: ${a.batteryHealth} %`);
  if (a.cycles != null && rules.cycles.appliesTo.includes(deviceType)) lines.push(`• Ciclos: ${a.cycles}`);
  const repair = rules.repairs.options.find((o) => o.value === a.repairs);
  if (repair) lines.push(`• Reparaciones: ${repair.label}`);
  const cosmetic = rules.cosmetic.options.find((o) => o.value === a.cosmetic);
  if (cosmetic) lines.push(`• Estado: ${cosmetic.label}`);
  lines.push(`• Caja: ${yesNo(a.hasBox)}`);
  if (rules.charger.appliesTo.includes(deviceType)) lines.push(`• Cargador: ${yesNo(a.hasCharger)}`);
  const acc = rules.accessories.filter((x) => a.accessories?.includes(x.value) && x.appliesTo.includes(deviceType));
  if (acc.length) lines.push(`• Incluye: ${acc.map((x) => x.label).join(', ')}`);
  return lines;
}

export function deviceLabel(device) {
  return device.capacity && device.capacity !== '-' ? `${device.model} ${device.capacity}` : device.model;
}

const ENCARGO = '(por encargo: espero que me pasen precio)';

export async function createInquiry({ type, name, phone, town, priceId, answers, productId, wanted }, userId = null) {
  const lines = [`Hola! Soy ${name}, de ${town}.`];
  const data = { type, name, phone, town, wanted: wanted ?? null, userId };

  // Un producto sin stock se trata como encargo
  let product = productId ? await getProduct(productId) : null;
  if (product && !isAvailable(product)) {
    data.wanted = [productLabel(product), wanted].filter(Boolean).join(' · ');
    data.productId = product.id;
    product = null;
  }

  if (type === 'BUY') {
    if (product) {
      data.productId = product.id;
      lines.push(`Me interesa el ${productLabel(product)} (USD ${product.priceUsd}). ¿Sigue disponible?`);
    } else {
      lines.push(`Estoy buscando: ${data.wanted} ${ENCARGO}`);
    }
  } else {
    const q = await quote({ priceId, answers, productId: type === 'TRADE' && product ? product.id : undefined });
    const device = deviceLabel(q.device);
    lines.push(type === 'TRADE' ? `Quiero canjear mi ${device}.` : `Quiero vender mi ${device}.`);
    lines.push(...describeAnswers(q.rules, q.device.deviceType, answers));
    lines.push(`Cotización aproximada: USD ${q.estimateUsd} (a confirmar cuando vean el equipo)`);
    data.payload = { device: q.device, answers, discounts: q.discounts, extras: q.extras };
    data.estimateUsd = q.estimateUsd;
    if (q.trade) {
      data.productId = q.product.id;
      data.differenceUsd = q.trade.differenceUsd;
      lines.push(`Lo cambio por: ${productLabel(q.product)} (USD ${q.product.priceUsd})`);
      lines.push(q.trade.toPay ? `Me queda pagar: USD ${q.trade.amountUsd}` : `Me queda a favor: USD ${q.trade.amountUsd}`);
    } else if (type === 'TRADE') {
      lines.push(`Lo quiero cambiar por: ${data.wanted} ${ENCARGO}`);
    }
  }

  data.summary = lines.join('\n');
  const inquiry = await prisma.inquiry.create({ data });
  const message = `${data.summary}\n(Consulta #${inquiry.id})`;
  return { inquiry, message };
}

export function listInquiries({ attended } = {}) {
  return prisma.inquiry.findMany({
    where: { attended },
    orderBy: [{ attended: 'asc' }, { createdAt: 'desc' }],
    include: { product: { select: { id: true, name: true, capacity: true, color: true, priceUsd: true } } },
    take: 300,
  });
}

export function updateInquiry(id, data) {
  return prisma.inquiry.update({ where: { id }, data });
}

export function deleteInquiry(id) {
  return prisma.inquiry.delete({ where: { id } });
}
