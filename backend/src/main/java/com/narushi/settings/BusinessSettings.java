package com.narushi.settings;

import java.math.BigDecimal;
import java.time.LocalTime;

/**
 * Business defaults (BUSINESS_RULES §1, §5, §12): default deadline and closing time for new menus, standard tiffin
 * prices, the "orders are confirmed by" text and the WhatsApp contact number ({@code null} when not set).
 */
public record BusinessSettings(
        LocalTime defaultDeadlineTime,
        LocalTime defaultClosingTime,
        BigDecimal standardHalfPrice,
        BigDecimal standardFullPrice,
        String confirmedByText,
        String whatsappNumber) {}
