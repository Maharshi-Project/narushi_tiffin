package com.narushi.billing;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface WeeklyBillRepository extends JpaRepository<WeeklyBill, UUID> {

    Optional<WeeklyBill> findByCustomerIdAndWeekStart(UUID customerId, LocalDate weekStart);

    Optional<WeeklyBill> findByIdAndCustomerId(UUID id, UUID customerId);

    List<WeeklyBill> findByCustomerIdOrderByWeekStartAsc(UUID customerId);

    List<WeeklyBill> findByWeekStartOrderByBillNumberAsc(LocalDate weekStart);

    List<WeeklyBill> findByCustomerIdIn(Collection<UUID> customerIds);

    /** Read from the database, not the persistence context: used after taking the customer's billing lock. */
    @Query("select b.status from WeeklyBill b where b.id = :id")
    BillStatus currentStatus(UUID id);

    long countByWeekStartAndStatus(LocalDate weekStart, BillStatus status);
}
