package com.narushi.billing;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface AdjustmentRepository extends JpaRepository<BillAdjustment, UUID> {

    List<BillAdjustment> findByBillIdOrderByCreatedAtAsc(UUID billId);

    boolean existsByBillId(UUID billId);

    @Query("select a.billId, sum(a.amount) from BillAdjustment a where a.billId in :billIds group by a.billId")
    List<Object[]> sumByBill(Collection<UUID> billIds);
}
