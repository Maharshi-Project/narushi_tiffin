package com.narushi.order;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface ChangeRequestRepository extends JpaRepository<OrderChangeRequest, UUID> {

    Optional<OrderChangeRequest> findFirstByOrderIdOrderByRequestedAtDesc(UUID orderId);

    List<OrderChangeRequest> findByOrderIdIn(Collection<UUID> orderIds);

    Optional<OrderChangeRequest> findByOrderIdAndStatus(UUID orderId, ChangeRequestStatus status);

    boolean existsByOrderIdAndStatus(UUID orderId, ChangeRequestStatus status);

    List<OrderChangeRequest> findByStatusOrderByRequestedAtAsc(ChangeRequestStatus status);

    long countByStatus(ChangeRequestStatus status);

    /** Read from the database, not the persistence context: used after taking the menu lock. */
    @Query("select r.status from OrderChangeRequest r where r.id = :id")
    ChangeRequestStatus currentStatus(UUID id);

    /** Pending requests lapse at their menu's closing time (BUSINESS_RULES §7). */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            update order_change_requests r set status = 'LAPSED', decided_at = :now
            from orders o join menus m on m.id = o.menu_id
            where r.order_id = o.id and r.status = 'PENDING' and m.closing_at <= :now
            """, nativeQuery = true)
    int lapseDue(Instant now);
}
