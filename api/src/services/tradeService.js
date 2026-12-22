import { prisma } from '../lib/prisma.js';
import { notFound } from '../lib/httpError.js';

export function listTradeModels({ deviceType, includeInactive = false } = {}) {
  return prisma.tradeModel.findMany({
    where: { deviceType, ...(includeInactive ? {} : { active: true }) },
    orderBy: [{ deviceType: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    include: { prices: { orderBy: { basePriceUsd: 'asc' } } },
  });
}

export async function getTradePrice(id) {
  const price = await prisma.tradePrice.findUnique({ where: { id }, include: { model: true } });
  if (!price || !price.model.active) throw notFound('Modelo o capacidad');
  return price;
}

export function createTradePrice(data) {
  return prisma.tradePrice.create({ data, include: { model: true } });
}

export function updateTradePrice(id, data) {
  return prisma.tradePrice.update({ where: { id }, data, include: { model: true } });
}

export function deleteTradePrice(id) {
  return prisma.tradePrice.delete({ where: { id } });
}

export function createTradeModel(data) {
  return prisma.tradeModel.create({ data, include: { prices: true } });
}

export function updateTradeModel(id, data) {
  return prisma.tradeModel.update({ where: { id }, data, include: { prices: true } });
}

// Borra el modelo con todas sus capacidades
export function deleteTradeModel(id) {
  return prisma.tradeModel.delete({ where: { id } });
}
