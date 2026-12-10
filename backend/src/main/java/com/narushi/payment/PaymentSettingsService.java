package com.narushi.payment;

import com.narushi.common.ApiException;
import com.narushi.settings.SettingsService;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The business UPI details and original QR image (BUSINESS_RULES §11, ARCHITECTURE §10). The image is stored and served
 * exactly as uploaded; it is never redrawn or re-encoded.
 */
@Service
class PaymentSettingsService {

    private static final String KEY_PREFIX = "db:";
    private static final Pattern UPI_ID = Pattern.compile("[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,63}");

    private final PaymentSettingsRepository settings;
    private final StoredFileRepository files;
    private final SettingsService businessSettings;
    private final Clock clock;

    PaymentSettingsService(
            PaymentSettingsRepository settings,
            StoredFileRepository files,
            SettingsService businessSettings,
            Clock clock) {
        this.settings = settings;
        this.files = files;
        this.businessSettings = businessSettings;
        this.clock = clock;
    }

    record AdminView(
            String upiId, String displayName, boolean enabled, boolean hasQr, String qrFilename, String qrVersion) {}

    /** What customers see next to their bill. {@code qrVersion} changes whenever the image is replaced. */
    record PaymentInfo(
            boolean enabled,
            String displayName,
            String upiId,
            boolean hasQr,
            String qrVersion,
            String whatsappNumber) {}

    record QrImage(byte[] bytes, String contentType, String downloadName) {}

    @Transactional(readOnly = true)
    AdminView adminView() {
        PaymentSettings s = row();
        return new AdminView(
                s.getUpiId(),
                s.getDisplayName(),
                s.isEnabled(),
                s.getQrObjectKey() != null,
                s.getQrOriginalFilename(),
                version(s));
    }

    @Transactional
    AdminView update(String upiId, String displayName, boolean enabled, UUID adminId) {
        PaymentSettings s = row();
        String upi = upiId == null || upiId.isBlank() ? null : upiId.strip();
        if (upi != null && !UPI_ID.matcher(upi).matches()) {
            throw ApiException.invalidField("upiId", "Enter a UPI ID like name@bank");
        }
        if (enabled && s.getQrObjectKey() == null) {
            throw ApiException.invalidField("enabled", "Upload the QR image before showing it to customers");
        }
        s.update(upi, displayName == null || displayName.isBlank() ? null : displayName.strip(), enabled, adminId);
        settings.flush();
        return adminView();
    }

    /** Replaces the QR with the uploaded original. PNG, JPEG or WebP up to 2 MB, recognised by content. */
    @Transactional
    AdminView replaceQr(byte[] bytes, String originalFilename, UUID adminId) {
        if (bytes == null || bytes.length == 0) {
            throw ApiException.invalidField("file", "Choose the QR image to upload");
        }
        if (bytes.length > QrImages.MAX_BYTES) {
            throw ApiException.invalidField("file", "Use an image up to 2 MB");
        }
        String contentType = QrImages.contentType(bytes)
                .orElseThrow(() -> ApiException.invalidField("file", "Upload a PNG, JPEG or WebP image"));
        PaymentSettings s = row();
        String previous = s.getQrObjectKey();
        StoredFile file = files.save(new StoredFile(
                contentType, filename(originalFilename, contentType), bytes, sha256(bytes), clock.instant()));
        s.replaceQr(KEY_PREFIX + file.getId(), filename(originalFilename, contentType), contentType, adminId);
        if (previous != null) {
            files.deleteById(fileId(previous));
        }
        settings.flush();
        return adminView();
    }

    @Transactional(readOnly = true)
    PaymentInfo info() {
        PaymentSettings s = row();
        String whatsapp = businessSettings.current().whatsappNumber();
        if (!s.isEnabled()) {
            return new PaymentInfo(false, null, null, false, null, whatsapp);
        }
        return new PaymentInfo(
                true, s.getDisplayName(), s.getUpiId(), s.getQrObjectKey() != null, version(s), whatsapp);
    }

    /** The original image; for customers only while payment details are switched on. */
    @Transactional(readOnly = true)
    Optional<QrImage> qr(boolean forAdmin) {
        PaymentSettings s = row();
        if (s.getQrObjectKey() == null || (!forAdmin && !s.isEnabled())) {
            return Optional.empty();
        }
        return files.findById(fileId(s.getQrObjectKey()))
                .map(f -> new QrImage(
                        f.getContent(), f.getContentType(), "upi-qr." + QrImages.extension(f.getContentType())));
    }

    private PaymentSettings row() {
        return settings.findById(PaymentSettings.ROW).orElseThrow();
    }

    private static String version(PaymentSettings s) {
        return s.getQrObjectKey() == null
                ? null
                : s.getQrObjectKey().substring(KEY_PREFIX.length(), KEY_PREFIX.length() + 8);
    }

    private static UUID fileId(String objectKey) {
        return UUID.fromString(objectKey.substring(KEY_PREFIX.length()));
    }

    private static String filename(String original, String contentType) {
        String name = original == null
                ? ""
                : original.replaceAll("[^A-Za-z0-9._ -]", "").strip();
        if (name.isEmpty()) {
            name = "upi-qr." + QrImages.extension(contentType);
        }
        return name.length() > 200 ? name.substring(name.length() - 200) : name;
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
