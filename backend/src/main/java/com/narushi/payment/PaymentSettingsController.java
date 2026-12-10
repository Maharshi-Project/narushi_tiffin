package com.narushi.payment;

import com.narushi.payment.PaymentSettingsService.AdminView;
import com.narushi.payment.PaymentSettingsService.PaymentInfo;
import com.narushi.payment.PaymentSettingsService.QrImage;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** UPI details: admins edit them and upload the QR; signed-in users read them and fetch the original QR image. */
@RestController
class PaymentSettingsController {

    private final PaymentSettingsService service;

    PaymentSettingsController(PaymentSettingsService service) {
        this.service = service;
    }

    record UpdateInput(
            @Size(max = 100, message = "Use at most 100 characters")
            String upiId,

            @Size(max = 100, message = "Use at most 100 characters")
            String displayName,

            boolean enabled) {}

    @GetMapping("/api/admin/payment-settings")
    AdminView adminView() {
        return service.adminView();
    }

    @PutMapping("/api/admin/payment-settings")
    AdminView update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateInput body) {
        return service.update(body.upiId(), body.displayName(), body.enabled(), admin(jwt));
    }

    @PostMapping(value = "/api/admin/payment-settings/qr", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    AdminView uploadQr(@AuthenticationPrincipal Jwt jwt, @RequestPart("file") MultipartFile file) throws IOException {
        return service.replaceQr(file.getBytes(), file.getOriginalFilename(), admin(jwt));
    }

    /** The QR as stored, even while hidden from customers, so the admin can check it. */
    @GetMapping("/api/admin/payment-settings/qr")
    ResponseEntity<byte[]> adminQr() {
        return image(service.qr(true).orElse(null), false);
    }

    @GetMapping("/api/payment-info")
    PaymentInfo info() {
        return service.info();
    }

    /** The original QR image; {@code download=true} asks the browser to save it. */
    @GetMapping("/api/payment-info/qr")
    ResponseEntity<byte[]> qr(@RequestParam(defaultValue = "false") boolean download) {
        return image(service.qr(false).orElse(null), download);
    }

    private static ResponseEntity<byte[]> image(QrImage qr, boolean download) {
        if (qr == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(qr.contentType()))
                .cacheControl(CacheControl.noCache().cachePrivate())
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        (download ? ContentDisposition.attachment() : ContentDisposition.inline())
                                .filename(qr.downloadName())
                                .build()
                                .toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(qr.bytes());
    }

    private static UUID admin(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
