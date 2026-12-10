package com.narushi.order;

import com.narushi.billing.BilledOrders;
import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Tells billing about the orders on its bills (see {@link BilledOrders}). */
@Component
class OrderBilling implements BilledOrders {

    private final OrderRepository orders;

    OrderBilling(OrderRepository orders) {
        this.orders = orders;
    }

    @Override
    public Map<UUID, BigDecimal> totals(Collection<UUID> billIds) {
        Map<UUID, BigDecimal> result = new HashMap<>();
        if (billIds.isEmpty()) {
            return result;
        }
        for (Object[] row : orders.totalsByBill(billIds)) {
            result.put((UUID) row[0], (BigDecimal) row[1]);
        }
        return result;
    }

    @Override
    public List<BilledOrder> ordersOn(UUID billId) {
        return orders.linesOnBill(billId).stream()
                .map(r -> new BilledOrder(
                        (UUID) r[0],
                        (String) r[1],
                        date(r[2]),
                        (String) r[3],
                        ((Number) r[5]).intValue(),
                        ((Number) r[6]).intValue(),
                        ((Number) r[7]).intValue(),
                        (BigDecimal) r[4]))
                .toList();
    }

    @Override
    public long countOn(UUID billId) {
        return orders.countByBillId(billId);
    }

    @Override
    public Map<UUID, Long> waiting(Collection<UUID> customerIds, LocalDate from, LocalDate to, LocalDate today) {
        Map<UUID, Long> result = new HashMap<>();
        if (customerIds.isEmpty()) {
            return result;
        }
        for (Object[] row : orders.waitingByCustomer(customerIds, from, to, today)) {
            result.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        return result;
    }

    private static LocalDate date(Object value) {
        return value instanceof LocalDate d ? d : ((Date) value).toLocalDate();
    }
}
