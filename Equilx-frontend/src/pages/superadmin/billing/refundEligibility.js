

// ==================================================
// REFUND ELIGIBILITY
// ==================================================

export function canRequestRefund(payment) {
  return [
    "SUCCEEDED",
    "PARTIALLY_REFUNDED",
  ].includes(
    payment?.paymentStatus ||
      payment?.status
  );
}
