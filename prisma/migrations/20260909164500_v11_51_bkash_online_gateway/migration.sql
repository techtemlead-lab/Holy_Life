ALTER TYPE "PaymentGatewayProvider" ADD VALUE IF NOT EXISTS 'BKASH';

ALTER TABLE "PaymentGatewayAttempt"
ADD COLUMN "providerPaymentId" TEXT;

CREATE UNIQUE INDEX "PaymentGatewayAttempt_providerPaymentId_key"
ON "PaymentGatewayAttempt"("providerPaymentId");
