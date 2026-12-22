-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "debtAmount" DOUBLE PRECISION,
ADD COLUMN     "debtCurrency" "Currency",
ADD COLUMN     "paymentPlan" TEXT;

-- AlterTable
ALTER TABLE "PurchasePayment" ADD COLUMN     "salePaymentId" INTEGER;

