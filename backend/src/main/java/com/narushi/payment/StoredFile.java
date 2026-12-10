package com.narushi.payment;

import jakarta.persistence.Basic;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/**
 * An uploaded file kept byte for byte in the database until object storage is chosen (ARCHITECTURE §10). Only the
 * UPI QR uses it.
 */
@Entity
@Table(name = "stored_files")
class StoredFile {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private String contentType;

    private String originalFilename;

    private int sizeBytes;

    private String sha256;

    @Basic(fetch = FetchType.LAZY)
    @Column(columnDefinition = "bytea")
    private byte[] content;

    private Instant createdAt;

    protected StoredFile() {}

    StoredFile(String contentType, String originalFilename, byte[] content, String sha256, Instant now) {
        this.contentType = contentType;
        this.originalFilename = originalFilename;
        this.sizeBytes = content.length;
        this.content = content;
        this.sha256 = sha256;
        this.createdAt = now;
    }

    UUID getId() {
        return id;
    }

    String getContentType() {
        return contentType;
    }

    String getSha256() {
        return sha256;
    }

    byte[] getContent() {
        return content;
    }
}
