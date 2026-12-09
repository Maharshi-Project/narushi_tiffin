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
}
