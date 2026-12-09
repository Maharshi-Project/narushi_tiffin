package com.narushi.billing;

/** How the customer paid; recorded on the payment, never on orders (ADR 0005). */
public enum PaymentMethod {
    CASH,
    UPI
}
