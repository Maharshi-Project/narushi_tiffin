package com.narushi.billing;

import java.math.BigDecimal;

/** Derived from payments applied, never set by hand (BUSINESS_RULES §10). */
public enum Settlement {
    UNPAID,
    PARTIALLY_PAID,
    PAID;

    static Settlement of(BigDecimal paid, BigDecimal balance) {
        if (balance.signum() <= 0) {
            return PAID;
        }
        return paid.signum() > 0 ? PARTIALLY_PAID : UNPAID;
    }
}
