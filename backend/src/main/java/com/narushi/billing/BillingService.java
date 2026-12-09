package com.narushi.billing;

import com.narushi.billing.BillRequests.AdjustmentInput;
import com.narushi.billing.BillRequests.AdjustmentType;
import com.narushi.billing.BillRequests.PaymentInput;
import com.narushi.billing.BillViews.AdjustmentView;
import com.narushi.billing.BillViews.AdminBillRow;
import com.narushi.billing.BillViews.AllocationView;
import com.narushi.billing.BillViews.AppliedPayment;
import com.narushi.billing.BillViews.BillDetail;
import com.narushi.billing.BillViews.BillSummary;
import com.narushi.billing.BillViews.BillingSnapshot;
import com.narushi.billing.BillViews.CustomerAccount;
import com.narushi.billing.BillViews.CustomerBills;
import com.narushi.billing.BillViews.Debtor;
import com.narushi.billing.BillViews.FinaliseWeekResult;
import com.narushi.billing.BillViews.PaymentView;
import com.narushi.billing.BillViews.Skipped;
import com.narushi.billing.BillViews.WeekBills;
import com.narushi.common.ApiException;
import com.narushi.common.BusinessClock;
import com.narushi.common.Texts;
import com.narushi.customer.CustomerService;
import com.narushi.customer.CustomerService.Contact;
import com.narushi.notification.NotificationService;
import com.narushi.notification.NotificationType;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Weekly bills, adjustments and payments (BUSINESS_RULES §10, §11, ADR 0004, ADR 0005). Every change for a customer
 * runs under that customer's billing lock, so a balance read for a decision cannot change underneath it.
 */
@Service
public class BillingService {

    private final WeeklyBillRepository bills;
    private final AdjustmentRepository adjustments;
    private final PaymentRepository payments;
    private final AllocationRepository allocations;
    private final BilledOrders orders;
    private final CustomerService customers;
    private final NotificationService notifications;
    private final CustomerBillingLock lock;
    private final BusinessClock clock;

    BillingService(
            WeeklyBillRepository bills,
            AdjustmentRepository adjustments,
            PaymentRepository payments,
            AllocationRepository allocations,
            BilledOrders orders,
            CustomerService customers,
            NotificationService notifications,
            CustomerBillingLock lock,
            BusinessClock clock) {
        this.bills = bills;
        this.adjustments = adjustments;
        this.payments = payments;
        this.allocations = allocations;
        this.orders = orders;
        this.customers = customers;
        this.notifications = notifications;
        this.lock = lock;
        this.clock = clock;
    }

    // --- For the order module --------------------------------------------------------------------------------------

    /** The customer's open bill for the menu date's week, created on their first delivered order of the week. */
    @Transactional(propagation = Propagation.MANDATORY)
    public UUID billForDelivery(UUID customerId, LocalDate menuDate) {
        lock.lock(customerId);
        LocalDate week = BillWeek.start(menuDate);
        WeeklyBill bill = bills.findByCustomerIdAndWeekStart(customerId, week)
                .orElseGet(() -> bills.save(new WeeklyBill(
                        BillWeek.billNumber(week, contact(customerId).customerCode()), customerId, week)));
        if (!bill.isOpen()) {
            throw ApiException.conflict(
                    "BILL_FINALISED",
                    "Bill " + bill.getBillNumber() + " for that week is already finalised. Add a charge on that bill"
                            + " instead, then cancel this order.");
        }
        return bill.getId();
    }

    /** What happened to a bill when one of its orders was cancelled. */
    public record CancelOutcome(boolean staysOnBill, String billNumber, BigDecimal credited) {}

    /**
     * An order on a bill was cancelled. On an open bill it simply leaves (the caller detaches it, then calls
     * {@link #dropIfEmpty}); on a finalised bill it stays and a credit for its amount is added.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public CancelOutcome orderCancelled(
            UUID customerId, UUID billId, UUID orderId, String orderNumber, BigDecimal amount, UUID adminId) {
        lock.lock(customerId);
        WeeklyBill bill = bill(billId);
        if (bill.isOpen()) {
            return new CancelOutcome(false, bill.getBillNumber(), null);
        }
        if (amount.signum() > 0) {
            adjustments.save(new BillAdjustment(
                    billId,
                    amount.negate(),
                    AdjustmentKind.ORDER_CANCELLED,
                    "Order " + orderNumber + " cancelled",
                    orderId,
                    null,
                    adminId,
                    now()));
        }
        return new CancelOutcome(true, bill.getBillNumber(), amount);
    }

    /** Removes an open bill left with nothing on it, so a bill exists only once a delivered order does. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void dropIfEmpty(UUID billId) {
        bills.findById(billId)
                .filter(WeeklyBill::isOpen)
                .filter(b -> orders.countOn(billId) == 0
                        && !adjustments.existsByBillId(billId)
                        && !allocations.existsByBillId(billId))
                .ifPresent(bills::delete);
    }

    // --- Customer --------------------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    CustomerBills customerBills(UUID customerId) {
        List<WeeklyBill> list = new ArrayList<>(bills.findByCustomerIdOrderByWeekStartAsc(customerId));
        Map<UUID, BillSummary> summaries = summaries(list);
        List<BillSummary> newestFirst =
                list.reversed().stream().map(b -> summaries.get(b.getId())).toList();
        return new CustomerBills(owed(newestFirst), overdue(newestFirst), newestFirst);
    }

    @Transactional(readOnly = true)
    BillDetail customerBill(UUID customerId, UUID billId) {
        WeeklyBill bill =
                bills.findByIdAndCustomerId(billId, customerId).orElseThrow(() -> ApiException.notFound("Bill"));
        return detail(bill, false);
    }

    // --- Admin: bills ----------------------------------------------------------------------------------------------

    /** Every bill of the week containing {@code date}. */
    @Transactional(readOnly = true)
    WeekBills week(LocalDate date) {
        LocalDate start = BillWeek.start(date);
        List<WeeklyBill> list = bills.findByWeekStartOrderByBillNumberAsc(start);
        Map<UUID, BillSummary> summaries = summaries(list);
        Set<UUID> customerIds = list.stream().map(WeeklyBill::getCustomerId).collect(Collectors.toSet());
        Map<UUID, Contact> contacts = customers.contacts(customerIds);
        Map<UUID, Long> waiting = orders.waiting(customerIds, start, start.plusDays(6), clock.today());
        List<AdminBillRow> rows = list.stream()
                .map(b -> {
                    long w = waiting.getOrDefault(b.getCustomerId(), 0L);
                    return new AdminBillRow(
                            summaries.get(b.getId()), contacts.get(b.getCustomerId()), w, finaliseBlock(b, w));
                })
                .sorted(Comparator.comparing(r -> r.customer().fullName(), String.CASE_INSENSITIVE_ORDER))
                .toList();
        BigDecimal total = sum(rows.stream().map(r -> r.bill().total()));
        BigDecimal paid = sum(rows.stream().map(r -> r.bill().paid()));
        return new WeekBills(start, BillWeek.lastServiceDay(start), total, paid, total.subtract(paid), rows);
    }

    @Transactional(readOnly = true)
    BillDetail adminBill(UUID billId) {
        return detail(bill(billId), true);
    }

    /**
     * Freezes a bill (BUSINESS_RULES §10): only once its week is over and none of the customer's orders that week can
     * still be delivered. Any negative balance on the customer's earlier finalised bills is carried into it.
     */
    @Transactional
    BillDetail finalise(UUID billId, UUID adminId) {
        WeeklyBill bill = bill(billId);
        lock.lock(bill.getCustomerId());
        if (bills.currentStatus(billId) != BillStatus.OPEN) {
            throw ApiException.conflict("BILL_FINALISED", "This bill is already finalised.");
        }
        String block = finaliseBlock(bill, waiting(bill));
        if (block != null) {
            throw ApiException.conflict(bill.isOpen() ? "CANNOT_FINALISE" : "BILL_FINALISED", block);
        }
        doFinalise(bill, adminId);
        return detail(bill, true);
    }

    /** Finalises every open bill of the week that can be; the rest are listed with the reason. */
    @Transactional
    FinaliseWeekResult finaliseWeek(LocalDate date, UUID adminId) {
        LocalDate start = BillWeek.start(date);
        List<WeeklyBill> open = bills.findByWeekStartOrderByBillNumberAsc(start).stream()
                .filter(WeeklyBill::isOpen)
                .sorted(Comparator.comparing(WeeklyBill::getCustomerId))
                .toList();
        Map<UUID, Contact> contacts =
                customers.contacts(open.stream().map(WeeklyBill::getCustomerId).collect(Collectors.toSet()));
        int finalised = 0;
        List<Skipped> skipped = new ArrayList<>();
        for (WeeklyBill bill : open) {
            lock.lock(bill.getCustomerId());
            if (bills.currentStatus(bill.getId()) != BillStatus.OPEN) {
                continue;
            }
            String block = finaliseBlock(bill, waiting(bill));
            if (block == null) {
                doFinalise(bill, adminId);
                finalised++;
            } else {
                skipped.add(new Skipped(
                        bill.getId(),
                        bill.getBillNumber(),
                        contacts.get(bill.getCustomerId()).fullName(),
                        block));
            }
        }
        return new FinaliseWeekResult(finalised, skipped);
    }

    private void doFinalise(WeeklyBill bill, UUID adminId) {
        Instant now = now();
        List<WeeklyBill> earlier = bills.findByCustomerIdOrderByWeekStartAsc(bill.getCustomerId()).stream()
                .filter(b -> !b.isOpen() && b.getWeekStart().isBefore(bill.getWeekStart()))
                .toList();
        Map<UUID, BillSummary> earlierSummaries = summaries(earlier);
        for (WeeklyBill old : earlier) {
            BigDecimal balance = earlierSummaries.get(old.getId()).balance();
            if (balance.signum() < 0) {
                BigDecimal credit = balance.negate();
                adjustments.save(new BillAdjustment(
                        old.getId(),
                        credit,
                        AdjustmentKind.CARRIED_FORWARD,
                        "Credit moved to bill " + bill.getBillNumber(),
                        null,
                        bill.getId(),
                        adminId,
                        now));
                adjustments.save(new BillAdjustment(
                        bill.getId(),
                        balance,
                        AdjustmentKind.CARRIED_FORWARD,
                        "Credit from bill " + old.getBillNumber(),
                        null,
                        old.getId(),
                        adminId,
                        now));
            }
        }
        bill.finalise(adminId, now);
        bills.flush();
        BillSummary s = summaries(List.of(bill)).get(bill.getId());
        notifications.notify(
                bill.getCustomerId(),
                NotificationType.BILL_FINALISED,
                "Bill " + bill.getBillNumber() + " is ready",
                "Your bill for " + Texts.day(s.weekStart()) + " to " + Texts.day(s.weekEnd()) + " is "
                        + Texts.money(s.total()) + "."
                        + (s.balance().signum() > 0
                                ? " Please pay " + Texts.money(s.balance()) + "."
                                : s.balance().signum() < 0
                                        ? " You have a credit of "
                                                + Texts.money(s.balance().negate()) + "."
                                        : " Nothing to pay."),
                "/my-bills/" + bill.getId());
    }

    /** A credit or charge the admin adds, on an open or finalised bill. */
    @Transactional
    BillDetail addAdjustment(UUID billId, AdjustmentInput input, UUID adminId) {
        WeeklyBill bill = bill(billId);
        lock.lock(bill.getCustomerId());
        BigDecimal amount =
                input.type() == AdjustmentType.CREDIT ? input.amount().negate() : input.amount();
        adjustments.save(new BillAdjustment(
                billId, amount, AdjustmentKind.MANUAL, input.reason().strip(), null, null, adminId, now()));
        adjustments.flush();
        return detail(bill, true);
    }

    // --- Admin: payments -------------------------------------------------------------------------------------------

    /**
     * Records money received (BUSINESS_RULES §11): never more than the customer owes across all their bills, applied
     * to the oldest bills with something left to pay first, open bills included.
     */
    @Transactional
    PaymentView recordPayment(PaymentInput input, UUID adminId) {
        UUID customerId = input.customerId();
        Contact customer = contact(customerId);
        if (input.paidOn().isAfter(clock.today())) {
            throw ApiException.invalidField("paidOn", "The date cannot be in the future");
        }
        lock.lock(customerId);
        List<WeeklyBill> list = bills.findByCustomerIdOrderByWeekStartAsc(customerId);
        Map<UUID, BillSummary> summaries = summaries(list);
        BigDecimal owed = owed(summaries.values());
        if (owed.signum() <= 0) {
            throw ApiException.conflict("NOTHING_OWED", customer.fullName() + " owes nothing right now.");
        }
        if (input.amount().compareTo(owed) > 0) {
            throw ApiException.conflict(
                    "PAYMENT_EXCEEDS_OWED",
                    customer.fullName() + " owes " + Texts.money(owed) + ". Record at most " + Texts.money(owed)
                            + "; settle anything extra with them directly.");
        }
        Payment payment = payments.save(new Payment(
                customerId,
                input.amount(),
                input.method(),
                input.paidOn(),
                blankToNull(input.reference()),
                blankToNull(input.notes()),
                adminId));
        BigDecimal remaining = input.amount();
        for (WeeklyBill bill : list) {
            BigDecimal balance = summaries.get(bill.getId()).balance();
            if (remaining.signum() == 0) {
                break;
            }
            if (balance.signum() > 0) {
                BigDecimal applied = balance.min(remaining);
                allocations.save(new PaymentAllocation(payment.getId(), bill.getId(), applied));
                remaining = remaining.subtract(applied);
            }
        }
        if (remaining.signum() != 0) {
            throw new IllegalStateException("Payment " + payment.getId() + " left " + remaining + " unallocated");
        }
        allocations.flush();
        return paymentViews(List.of(payment), Map.of(customerId, customer)).getFirst();
    }

    /** Customers who owe money, most overdue first. */
    @Transactional(readOnly = true)
    List<Debtor> debtors() {
        List<WeeklyBill> all = bills.findAll();
        Map<UUID, BillSummary> summaries = summaries(all);
        Map<UUID, List<WeeklyBill>> byCustomer = all.stream()
                .sorted(Comparator.comparing(WeeklyBill::getWeekStart))
                .collect(Collectors.groupingBy(WeeklyBill::getCustomerId, LinkedHashMap::new, Collectors.toList()));
        Map<UUID, Contact> contacts = customers.contacts(byCustomer.keySet());
        List<Debtor> result = new ArrayList<>();
        byCustomer.forEach((customerId, list) -> {
            List<BillSummary> s =
                    list.stream().map(b -> summaries.get(b.getId())).toList();
            BigDecimal owed = owed(s);
            if (owed.signum() > 0) {
                List<BillSummary> unpaid =
                        s.stream().filter(b -> b.balance().signum() > 0).toList();
                result.add(new Debtor(
                        contacts.get(customerId),
                        owed,
                        overdue(s),
                        unpaid.isEmpty() ? null : unpaid.getFirst().weekStart(),
                        unpaid.size()));
            }
        });
        result.sort(Comparator.comparing(Debtor::overdue)
                .thenComparing(Debtor::owed)
                .reversed()
                .thenComparing(d -> d.customer().fullName(), String.CASE_INSENSITIVE_ORDER));
        return result;
    }

    @Transactional(readOnly = true)
    CustomerAccount account(UUID customerId) {
        Contact customer = contact(customerId);
        List<WeeklyBill> list = bills.findByCustomerIdOrderByWeekStartAsc(customerId);
        Map<UUID, BillSummary> summaries = summaries(list);
        List<BillSummary> newestFirst =
                list.reversed().stream().map(b -> summaries.get(b.getId())).toList();
        return new CustomerAccount(
                customer,
                owed(newestFirst),
                newestFirst,
                paymentViews(
                        payments.findByCustomerIdOrderByPaidOnDescCreatedAtDesc(customerId),
                        Map.of(customerId, customer)));
    }

    @Transactional(readOnly = true)
    List<PaymentView> recentPayments() {
        List<Payment> list = payments.findByOrderByCreatedAtDesc(Limit.of(30));
        return paymentViews(
                list,
                customers.contacts(list.stream().map(Payment::getCustomerId).collect(Collectors.toSet())));
    }

    /** For the admin dashboard. */
    @Transactional(readOnly = true)
    public BillingSnapshot snapshot() {
        List<Debtor> owing = debtors();
        LocalDate lastWeek = BillWeek.start(clock.today()).minusWeeks(1);
        return new BillingSnapshot(
                owing.size(),
                sum(owing.stream().map(Debtor::owed)),
                sum(owing.stream().map(Debtor::overdue)),
                lastWeek,
                bills.countByWeekStartAndStatus(lastWeek, BillStatus.OPEN));
    }

    // --- Derivations -----------------------------------------------------------------------------------------------

    private Map<UUID, BillSummary> summaries(Collection<WeeklyBill> list) {
        if (list.isEmpty()) {
            return Map.of();
        }
        List<UUID> ids = list.stream().map(WeeklyBill::getId).toList();
        Map<UUID, BigDecimal> orderTotals = orders.totals(ids);
        Map<UUID, BigDecimal> adjustmentTotals = sums(adjustments.sumByBill(ids));
        Map<UUID, BigDecimal> paidTotals = sums(allocations.sumByBill(ids));
        Map<UUID, BillSummary> result = new HashMap<>();
        for (WeeklyBill b : list) {
            BigDecimal ordersTotal = orderTotals.getOrDefault(b.getId(), BigDecimal.ZERO);
            BigDecimal adjustmentsTotal = adjustmentTotals.getOrDefault(b.getId(), BigDecimal.ZERO);
            BigDecimal paid = paidTotals.getOrDefault(b.getId(), BigDecimal.ZERO);
            BigDecimal total = ordersTotal.add(adjustmentsTotal);
            BigDecimal balance = total.subtract(paid);
            result.put(
                    b.getId(),
                    new BillSummary(
                            b.getId(),
                            b.getBillNumber(),
                            b.getWeekStart(),
                            BillWeek.lastServiceDay(b.getWeekStart()),
                            b.getStatus(),
                            ordersTotal,
                            adjustmentsTotal,
                            total,
                            paid,
                            balance,
                            Settlement.of(paid, balance),
                            b.getFinalisedAt()));
        }
        return result;
    }

    private BillDetail detail(WeeklyBill bill, boolean forAdmin) {
        BillSummary summary = summaries(List.of(bill)).get(bill.getId());
        List<AdjustmentView> adjustmentViews = adjustments.findByBillIdOrderByCreatedAtAsc(bill.getId()).stream()
                .map(a -> new AdjustmentView(a.getId(), a.getKind(), a.getAmount(), a.getReason(), a.getCreatedAt()))
                .toList();
        List<PaymentAllocation> applied = allocations.findByBillId(bill.getId());
        Map<UUID, Payment> paymentsById =
                payments
                        .findAllById(applied.stream()
                                .map(PaymentAllocation::getPaymentId)
                                .toList())
                        .stream()
                        .collect(Collectors.toMap(Payment::getId, Function.identity()));
        List<AppliedPayment> paymentViews = applied.stream()
                .map(a -> {
                    Payment p = paymentsById.get(a.getPaymentId());
                    return new AppliedPayment(
                            p.getId(), p.getPaidOn(), p.getMethod(), p.getReference(), a.getAmount(), p.getAmount());
                })
                .sorted(Comparator.comparing(AppliedPayment::paidOn))
                .toList();
        long waiting = forAdmin ? waiting(bill) : 0;
        return new BillDetail(
                summary,
                orders.ordersOn(bill.getId()),
                adjustmentViews,
                paymentViews,
                forAdmin ? contact(bill.getCustomerId()) : null,
                waiting,
                forAdmin ? finaliseBlock(bill, waiting) : null);
    }

    private List<PaymentView> paymentViews(List<Payment> list, Map<UUID, Contact> contacts) {
        if (list.isEmpty()) {
            return List.of();
        }
        Map<UUID, List<PaymentAllocation>> byPayment =
                allocations.findByPaymentIdIn(list.stream().map(Payment::getId).toList()).stream()
                        .collect(Collectors.groupingBy(PaymentAllocation::getPaymentId));
        Map<UUID, String> numbers = bills
                .findAllById(byPayment.values().stream()
                        .flatMap(List::stream)
                        .map(PaymentAllocation::getBillId)
                        .collect(Collectors.toSet()))
                .stream()
                .collect(Collectors.toMap(WeeklyBill::getId, WeeklyBill::getBillNumber));
        return list.stream()
                .map(p -> new PaymentView(
                        p.getId(),
                        contacts.get(p.getCustomerId()),
                        p.getAmount(),
                        p.getMethod(),
                        p.getPaidOn(),
                        p.getReference(),
                        p.getNotes(),
                        p.getCreatedAt(),
                        byPayment.getOrDefault(p.getId(), List.of()).stream()
                                .map(a -> new AllocationView(a.getBillId(), numbers.get(a.getBillId()), a.getAmount()))
                                .sorted(Comparator.comparing(AllocationView::billNumber))
                                .toList()))
                .toList();
    }

    /** Null when the bill can be finalised now; otherwise the reason, as the admin should read it. */
    private String finaliseBlock(WeeklyBill bill, long waiting) {
        if (!bill.isOpen()) {
            return "This bill is already finalised.";
        }
        LocalDate saturday = BillWeek.lastServiceDay(bill.getWeekStart());
        if (!clock.today().isAfter(saturday)) {
            return "This bill can be finalised from " + Texts.day(saturday.plusDays(1)) + ", after the week ends.";
        }
        if (waiting > 0) {
            return waiting == 1
                    ? "1 order from this week is not delivered yet. Mark it delivered or cancel it first."
                    : waiting + " orders from this week are not delivered yet. Mark them delivered or cancel them"
                            + " first.";
        }
        return null;
    }

    private long waiting(WeeklyBill bill) {
        return orders.waiting(
                        List.of(bill.getCustomerId()),
                        bill.getWeekStart(),
                        bill.getWeekStart().plusDays(6),
                        clock.today())
                .getOrDefault(bill.getCustomerId(), 0L);
    }

    /** Net of every bill: negative means the customer has credit. */
    private static BigDecimal owed(Collection<BillSummary> list) {
        return sum(list.stream().map(BillSummary::balance));
    }

    /** What is still owed on finalised bills, never below zero. */
    private static BigDecimal overdue(Collection<BillSummary> list) {
        BigDecimal net = sum(
                list.stream().filter(b -> b.status() == BillStatus.FINALISED).map(BillSummary::balance));
        return net.signum() > 0 ? net : BigDecimal.ZERO;
    }

    private static Map<UUID, BigDecimal> sums(List<Object[]> rows) {
        Map<UUID, BigDecimal> result = new HashMap<>();
        for (Object[] row : rows) {
            result.put((UUID) row[0], (BigDecimal) row[1]);
        }
        return result;
    }

    private static BigDecimal sum(java.util.stream.Stream<BigDecimal> values) {
        return values.reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private WeeklyBill bill(UUID billId) {
        return bills.findById(billId).orElseThrow(() -> ApiException.notFound("Bill"));
    }

    private Contact contact(UUID customerId) {
        Contact c = customers.contacts(List.of(customerId)).get(customerId);
        if (c == null) {
            throw ApiException.notFound("Customer");
        }
        return c;
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    private Instant now() {
        return clock.now().toInstant();
    }
}
