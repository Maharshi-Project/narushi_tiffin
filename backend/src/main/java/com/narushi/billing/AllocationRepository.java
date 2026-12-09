package com.narushi.billing;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface AllocationRepository extends JpaRepository<PaymentAllocation, PaymentAllocation.Key> {

    List<PaymentAllocation> findByBillId(UUID billId);

    List<PaymentAllocation> findByPaymentIdIn(Collection<UUID> paymentIds);

    boolean existsByBillId(UUID billId);

    @Query("select a.billId, sum(a.amount) from PaymentAllocation a where a.billId in :billIds group by a.billId")
    List<Object[]> sumByBill(Collection<UUID> billIds);
}
