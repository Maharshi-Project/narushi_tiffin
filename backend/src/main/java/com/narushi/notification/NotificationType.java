package com.narushi.notification;

/** BUSINESS_RULES §12. */
public enum NotificationType {
    // To the customer
    ORDER_CONFIRMED,
    ORDER_REJECTED,
    ORDER_CANCELLED,
    CHANGE_APPROVED,
    CHANGE_REJECTED,
    BILL_FINALISED,
    // To every admin
    CUSTOMER_SIGNED_UP,
    ORDER_PLACED,
    LATE_ORDER_PLACED,
    ORDER_CANCELLED_BY_CUSTOMER,
    CHANGE_REQUESTED
}
