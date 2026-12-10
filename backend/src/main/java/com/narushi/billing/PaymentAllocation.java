package com.narushi.billing;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.math.BigDecimal;
import java.util.Objects;
import java.util.UUID;

/** The part of a payment applied to one bill. */
@Entity
@Table(name = "payment_allocations")
@IdClass(PaymentAllocation.Key.class)
class PaymentAllocation {

    static class Key implements Serializable {
        private UUID paymentId;
        private UUID billId;

        @Override
        public boolean equals(Object o) {
            return o instanceof Key k && Objects.equals(paymentId, k.paymentId) && Objects.equals(billId, k.billId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(paymentId, billId);
        }
    }

    @Id
    private UUID paymentId;

    @Id
    private UUID billId;

    private BigDecimal amount;

    protected PaymentAllocation() {}

    PaymentAllocation(UUID paymentId, UUID billId, BigDecimal amount) {
        this.paymentId = paymentId;
        this.billId = billId;
        this.amount = amount;
    }

    UUID getPaymentId() {
        return paymentId;
    }

    UUID getBillId() {
        return billId;
    }

    BigDecimal getAmount() {
        return amount;
    }
}
