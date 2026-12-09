package com.narushi.settings;

import com.narushi.common.ApiException;
import com.narushi.common.MobileNumber;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads and writes {@link BusinessSettings}. Other modules call {@link #current()}. */
@Service
public class SettingsService {

    static final String DEADLINE = "default_deadline_time";
    static final String CLOSING = "default_closing_time";
    static final String HALF_PRICE = "standard_half_price";
    static final String FULL_PRICE = "standard_full_price";
    static final String CONFIRMED_BY = "confirmed_by_text";
    static final String WHATSAPP = "whatsapp_number";

    private final AppSettingRepository settings;
    private final Clock clock;

    SettingsService(AppSettingRepository settings, Clock clock) {
        this.settings = settings;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public BusinessSettings current() {
        Map<String, String> values =
                settings.findAll().stream().collect(Collectors.toMap(AppSetting::getKey, AppSetting::getValue));
        String whatsapp = values.getOrDefault(WHATSAPP, "");
        return new BusinessSettings(
                LocalTime.parse(values.get(DEADLINE)),
                LocalTime.parse(values.get(CLOSING)),
                new BigDecimal(values.get(HALF_PRICE)),
                new BigDecimal(values.get(FULL_PRICE)),
                values.getOrDefault(CONFIRMED_BY, ""),
                whatsapp.isBlank() ? null : whatsapp);
    }

    @Transactional
    BusinessSettings update(SettingsRequest request, UUID adminId) {
        LocalTime deadline = SettingsRequest.time(request.defaultDeadlineTime());
        LocalTime closing = SettingsRequest.time(request.defaultClosingTime());
        if (deadline.isAfter(closing)) {
            throw ApiException.invalidField("defaultDeadlineTime", "The deadline must not be after the closing time");
        }
        String whatsapp =
                request.whatsappNumber() == null || request.whatsappNumber().isBlank()
                        ? ""
                        : MobileNumber.fromField("whatsappNumber", request.whatsappNumber());

        Map<String, String> values = new LinkedHashMap<>();
        values.put(DEADLINE, deadline.toString());
        values.put(CLOSING, closing.toString());
        values.put(HALF_PRICE, request.standardHalfPrice().setScale(2).toPlainString());
        values.put(FULL_PRICE, request.standardFullPrice().setScale(2).toPlainString());
        values.put(
                CONFIRMED_BY,
                request.confirmedByText() == null
                        ? ""
                        : request.confirmedByText().strip());
        values.put(WHATSAPP, whatsapp);

        Map<String, AppSetting> rows = settings.findAllById(values.keySet()).stream()
                .collect(Collectors.toMap(AppSetting::getKey, Function.identity()));
        values.forEach((key, value) -> {
            AppSetting row = rows.computeIfAbsent(key, k -> settings.save(new AppSetting(k)));
            row.set(value, adminId, clock.instant());
        });
        return current();
    }
}
