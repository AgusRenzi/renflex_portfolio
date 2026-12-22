-- AlterTable
ALTER TABLE "Inquiry" ADD COLUMN     "wanted" TEXT;

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- DropTable (se sacó el recorrido de entregas)
DROP TABLE "DeliveryStop";
