-- CreateEnum
CREATE TYPE "Category" AS ENUM ('IPHONE', 'MAC', 'IPAD', 'AIRPODS', 'WATCH', 'ACCESORIOS', 'CONSOLAS', 'NOTEBOOKS', 'CELULARES');

-- CreateEnum
CREATE TYPE "Condition" AS ENUM ('NEW', 'USED');

-- CreateEnum
CREATE TYPE "DeviceType" AS ENUM ('IPHONE', 'MACBOOK', 'IPAD', 'PLAYSTATION');

-- CreateEnum
CREATE TYPE "InquiryType" AS ENUM ('SELL', 'TRADE', 'BUY');

-- CreateTable
CREATE TABLE "Product" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "category" "Category" NOT NULL,
    "condition" "Condition" NOT NULL,
    "capacity" TEXT,
    "color" TEXT,
    "batteryHealth" INTEGER,
    "priceUsd" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 1,
    "imageUrl" TEXT,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradeModel" (
    "id" SERIAL NOT NULL,
    "deviceType" "DeviceType" NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "TradeModel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradePrice" (
    "id" SERIAL NOT NULL,
    "modelId" INTEGER NOT NULL,
    "capacity" TEXT NOT NULL,
    "basePriceUsd" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TradePrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inquiry" (
    "id" SERIAL NOT NULL,
    "type" "InquiryType" NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "town" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "payload" JSONB,
    "estimateUsd" INTEGER,
    "productId" INTEGER,
    "differenceUsd" INTEGER,
    "attended" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Inquiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryStop" (
    "id" SERIAL NOT NULL,
    "town" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DeliveryStop_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Product_active_category_idx" ON "Product"("active", "category");

-- CreateIndex
CREATE UNIQUE INDEX "TradeModel_name_key" ON "TradeModel"("name");

-- CreateIndex
CREATE UNIQUE INDEX "TradePrice_modelId_capacity_key" ON "TradePrice"("modelId", "capacity");

-- CreateIndex
CREATE INDEX "Inquiry_attended_createdAt_idx" ON "Inquiry"("attended", "createdAt");

-- AddForeignKey
ALTER TABLE "TradePrice" ADD CONSTRAINT "TradePrice_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "TradeModel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
