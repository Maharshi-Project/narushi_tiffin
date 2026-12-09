package com.narushi.billing;

import com.narushi.billing.BilledOrders.BilledOrder;
import com.narushi.customer.CustomerService.Contact;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Response shapes of the billing endpoints. Every amount is derived (DATABASE_DESIGN §2). */
public final class BillViews {

    private BillViews() {}

    /** total = orders + adjustments; balance = total − paid (negative = credit). */
    public record BillSummary(
            UUID id,
            String billNumber,
            LocalDate weekStart,
            LocalDate weekEnd,
            BillStatus status,
            BigDecimal ordersTotal,
            BigDecimal adjustmentsTotal,
            BigDecimal total,
            BigDecimal paid,
            BigDecimal balance,
            Settlement settlement,
            Instant finalisedAt) {}

    public record AdjustmentView(UUID id, AdjustmentKind kind, BigDecimal amount, String reason, Instant createdAt) {}

    /** The part of one payment applied to this bill. */
    public record AppliedPayment(
            UUID paymentId,
            LocalDate paidOn,
            PaymentMethod method,
            String reference,
            BigDecimal amount,
            BigDecimal paymentAmount) {}

    /**
     * One bill with its lines. {@code customer}, {@code waitingOrders} and {@code finaliseBlock} are for admins:
     * finaliseBlock is null when the bill can be finalised now, otherwise why not.
     */
    public record BillDetail(
            BillSummary bill,
            List<BilledOrder> orders,
            List<AdjustmentView> adjustments,
            List<AppliedPayment> payments,
            Contact customer,
            long waitingOrders,
            String finaliseBlock) {}

    /**
     * A customer's bills, newest first. {@code owed} nets every bill (negative = credit); {@code overdue} is what is
     * still owed on finalised bills, shown as "Outstanding from last week".
     */
    public record CustomerBills(BigDecimal owed, BigDecimal overdue, List<BillSummary> bills) {}

    public record AdminBillRow(BillSummary bill, Contact customer, long waitingOrders, String finaliseBlock) {}

    public record WeekBills(
            LocalDate weekStart,
            LocalDate weekEnd,
            BigDecimal total,
            BigDecimal paid,
            BigDecimal balance,
            List<AdminBillRow> bills) {}

    public record Skipped(UUID billId, String billNumber, String customerName, String reason) {}

    public record FinaliseWeekResult(int finalised, List<Skipped> skipped) {}

    public record AllocationView(UUID billId, String billNumber, BigDecimal amount) {}

    public record PaymentView(
            UUID id,
            Contact customer,
            BigDecimal amount,
            PaymentMethod method,
            LocalDate paidOn,
            String reference,
            String notes,
            Instant recordedAt,
            List<AllocationView> allocations) {}

    /** A customer who owes money: {@code overdue} is the part on finalised bills. */
    public record Debtor(
            Contact customer, BigDecimal owed, BigDecimal overdue, LocalDate oldestUnpaidWeek, int unpaidBills) {}

    public record CustomerAccount(
            Contact customer, BigDecimal owed, List<BillSummary> bills, List<PaymentView> payments) {}

    /** Billing figures for the admin dashboard. */
    public record BillingSnapshot(
            long customersOwing,
            BigDecimal owed,
            BigDecimal overdue,
            LocalDate lastWeekStart,
            long lastWeekOpenBills) {}
}
