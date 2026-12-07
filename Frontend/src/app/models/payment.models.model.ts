export interface PaymentRequest {
  orderId: number;
  amount: number;
  currency: string;
  customerEmail?: string;
  customerName?: string;
  customerPhone?: string;
}

export interface PaymentResult {
  isSuccess: boolean;
  gatewayName?: string;
  checkoutUrl?: string;
  paymentKey?: string;
  transactionId?: string;
  message?: string;
}