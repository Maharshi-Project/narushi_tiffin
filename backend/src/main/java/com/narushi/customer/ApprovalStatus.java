package com.narushi.customer;

/** Whether a customer may order. Only {@link #APPROVED} customers can (BUSINESS_RULES §2). */
public enum ApprovalStatus {
    PENDING,
    APPROVED,
    REJECTED,
    BLOCKED
}
