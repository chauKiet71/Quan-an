-- Chốt đối soát doanh thu cuối ngày
CREATE TABLE "CashClosing" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "openingFloat" INTEGER NOT NULL,
    "cashExpenses" INTEGER NOT NULL DEFAULT 0,
    "countedCash" INTEGER NOT NULL,
    "bankReceived" INTEGER NOT NULL,
    "nextFloat" INTEGER NOT NULL,
    "cashSales" INTEGER NOT NULL,
    "transferSales" INTEGER NOT NULL,
    "billCount" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CashClosing_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CashClosing_restaurantId_day_key" ON "CashClosing"("restaurantId", "day");

ALTER TABLE "CashClosing" ADD CONSTRAINT "CashClosing_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
