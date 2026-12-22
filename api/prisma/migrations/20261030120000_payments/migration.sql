-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('MONEY', 'DEVICE');

-- AlterEnum
ALTER TYPE "UnitStatus" ADD VALUE 'GIVEN';

-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "paidAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "balanceAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "balanceCurrency" "Currency" NOT NULL DEFAULT 'USD',
ADD COLUMN     "collectedAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "paymentPlan" TEXT;

-- CreateTable
CREATE TABLE "SalePayment" (
    "id" SERIAL NOT NULL,
    "saleId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "currency" "Currency" NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountArs" DOUBLE PRECISION NOT NULL,
    "covers" DOUBLE PRECISION NOT NULL,
    "method" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchasePayment" (
    "id" SERIAL NOT NULL,
    "purchaseId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "kind" "PaymentKind" NOT NULL DEFAULT 'MONEY',
    "currency" "Currency" NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountArs" DOUBLE PRECISION NOT NULL,
    "covers" DOUBLE PRECISION NOT NULL,
    "unitId" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchasePayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SalePayment_date_idx" ON "SalePayment"("date");

-- CreateIndex
CREATE UNIQUE INDEX "PurchasePayment_unitId_key" ON "PurchasePayment"("unitId");

-- CreateIndex
CREATE INDEX "PurchasePayment_date_idx" ON "PurchasePayment"("date");

-- AddForeignKey
ALTER TABLE "SalePayment" ADD CONSTRAINT "SalePayment_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchasePayment" ADD CONSTRAINT "PurchasePayment_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchasePayment" ADD CONSTRAINT "PurchasePayment_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Lo cargado antes de este cambio se considera pagado y cobrado
UPDATE "Purchase" SET "paidAmount" = CASE WHEN "currency" = 'USD' THEN "totalUsd" ELSE "totalArs" END;
UPDATE "Sale" SET
  "balanceCurrency" = "currency",
  "balanceAmount" = CASE WHEN "currency" = 'USD' THEN "totalUsd" - "tradeInUsd" ELSE "totalArs" - "tradeInUsd" * "rate" END,
  "collectedAmount" = CASE WHEN "currency" = 'USD' THEN "totalUsd" - "tradeInUsd" ELSE "totalArs" - "tradeInUsd" * "rate" END;
