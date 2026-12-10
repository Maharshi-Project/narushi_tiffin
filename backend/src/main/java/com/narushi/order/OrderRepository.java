package com.narushi.order;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface OrderRepository extends JpaRepository<CustomerOrder, UUID> {

    Optional<CustomerOrder> findByIdAndCustomerId(UUID id, UUID customerId);

    Optional<CustomerOrder> findByCustomerIdAndIdempotencyKey(UUID customerId, UUID idempotencyKey);

    List<CustomerOrder> findByCustomerIdOrderByPlacedAtDesc(UUID customerId, Limit limit);

    List<CustomerOrder> findByMenuIdAndStatusInOrderByPlacedAtAsc(UUID menuId, Collection<OrderStatus> statuses);

    long countByMenuIdAndStatusIn(UUID menuId, Collection<OrderStatus> statuses);

    // --- Capacity (BUSINESS_RULES §8): what PLACED, CONFIRMED and DELIVERED orders hold --------------------------

    @Query(value = """
            select coalesce(sum(t.quantity), 0) from order_tiffins t join orders o on o.id = t.order_id
            where o.menu_id = :menuId and o.status in ('PLACED', 'CONFIRMED', 'DELIVERED') and o.id <> :exclude
            """, nativeQuery = true)
    long heldTiffins(UUID menuId, UUID exclude);

    @Query(value = """
            select p.dish_menu_item_id, sum(t.quantity)
            from order_tiffin_pairs p join order_tiffins t on t.id = p.order_tiffin_id join orders o on o.id = t.order_id
            where o.menu_id = :menuId and o.status in ('PLACED', 'CONFIRMED', 'DELIVERED') and o.id <> :exclude
            group by p.dish_menu_item_id
            union all
            select e.menu_item_id, sum(e.quantity) from order_extras e join orders o on o.id = e.order_id
            where o.menu_id = :menuId and o.status in ('PLACED', 'CONFIRMED', 'DELIVERED') and o.id <> :exclude
            group by e.menu_item_id
            """, nativeQuery = true)
    List<Object[]> heldByItem(UUID menuId, UUID exclude);

    @Query(value = """
            select p.dish_menu_item_id from order_tiffin_pairs p join order_tiffins t on t.id = p.order_tiffin_id
              join orders o on o.id = t.order_id where o.menu_id = :menuId
            union
            select p.base_menu_item_id from order_tiffin_pairs p join order_tiffins t on t.id = p.order_tiffin_id
              join orders o on o.id = t.order_id where o.menu_id = :menuId
            union
            select e.menu_item_id from order_extras e join orders o on o.id = e.order_id where o.menu_id = :menuId
            """, nativeQuery = true)
    List<Object> itemsInUse(UUID menuId);

    // --- Expiry (BUSINESS_RULES §7): still unconfirmed when the menu date ends ------------------------------------

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = """
            with due as (
              select o.id, o.status from orders o join menus m on m.id = o.menu_id
              where m.menu_date < :today and o.status in ('PLACED', 'LATE_PLACED')
              for update of o
            ), expired as (
              update orders o set status = 'EXPIRED', updated_at = now(), version = o.version + 1
              from due where o.id = due.id returning o.id
            )
            insert into order_status_history (order_id, old_status, new_status, note)
            select due.id, due.status, 'EXPIRED', 'Not confirmed by the end of the menu day' from due
            """, nativeQuery = true)
    int expireUnconfirmedBefore(LocalDate today);

    // --- Delivery and billing (BUSINESS_RULES §7, §10) ---------------------------------------------------------------

    /** Confirmed orders of days before {@code today} that nobody marked delivered. */
    @Query(value = """
            select count(*) from orders o join menus m on m.id = o.menu_id
            where o.status = 'CONFIRMED' and m.menu_date < :today
            """, nativeQuery = true)
    long countUndeliveredBefore(LocalDate today);

    @Query(value = """
            select m.menu_date, count(*) from orders o join menus m on m.id = o.menu_id
            where o.status = 'CONFIRMED' and m.menu_date < :today group by m.menu_date order by m.menu_date
            """, nativeQuery = true)
    List<Object[]> undeliveredDaysBefore(LocalDate today);

    @Query(value = """
            select o.bill_id, sum(o.total_amount) from orders o where o.bill_id in (:billIds) group by o.bill_id
            """, nativeQuery = true)
    List<Object[]> totalsByBill(Collection<UUID> billIds);

    @Query(value = """
            select o.id, o.order_number, m.menu_date, o.status, o.total_amount,
              coalesce((select sum(t.quantity) from order_tiffins t where t.order_id = o.id and t.size = 'HALF'), 0),
              coalesce((select sum(t.quantity) from order_tiffins t where t.order_id = o.id and t.size = 'FULL'), 0),
              coalesce((select sum(e.quantity) from order_extras e where e.order_id = o.id), 0)
            from orders o join menus m on m.id = o.menu_id where o.bill_id = :billId
            order by m.menu_date, o.order_number
            """, nativeQuery = true)
    List<Object[]> linesOnBill(UUID billId);

    long countByBillId(UUID billId);

    @Query(value = """
            select o.customer_id, count(*) from orders o join menus m on m.id = o.menu_id
            where o.customer_id in (:customerIds) and m.menu_date between :from and :to
              and (o.status = 'CONFIRMED' or (o.status in ('PLACED', 'LATE_PLACED') and m.menu_date >= :today))
            group by o.customer_id
            """, nativeQuery = true)
    List<Object[]> waitingByCustomer(Collection<UUID> customerIds, LocalDate from, LocalDate to, LocalDate today);
}
