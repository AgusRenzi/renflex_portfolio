-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "costUsd" INTEGER,
ADD COLUMN     "fromSupplier" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "supplierId" INTEGER;

-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "supplierId" INTEGER;

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "linkedPurchaseId" INTEGER;

-- CreateTable
CREATE TABLE "Supplier" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "note" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_name_key" ON "Supplier"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Sale_linkedPurchaseId_key" ON "Sale"("linkedPurchaseId");

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Los proveedores que ya figuraban como texto en compras pasan a ser proveedores
INSERT INTO "Supplier" ("name")
SELECT DISTINCT TRIM("supplier") FROM "Purchase" WHERE "kind" = 'PURCHASE' AND "supplier" IS NOT NULL AND TRIM("supplier") <> ''
ON CONFLICT ("name") DO NOTHING;
UPDATE "Purchase" p SET "supplierId" = s."id" FROM "Supplier" s WHERE p."kind" = 'PURCHASE' AND TRIM(p."supplier") = s."name";
