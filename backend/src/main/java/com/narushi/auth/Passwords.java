package com.narushi.auth;

import java.security.SecureRandom;

/** Password rules and admin-issued temporary passwords (ADR 0006). */
public final class Passwords {

    public static final int MIN_LENGTH = 8;
    public static final int MAX_LENGTH = 72; // bcrypt ignores bytes beyond 72

    // No 0/O, 1/l/I: temporary passwords are read out or typed from a WhatsApp message.
    private static final String ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private Passwords() {}

    static String temporary() {
        StringBuilder sb = new StringBuilder(10);
        for (int i = 0; i < 10; i++) {
            if (i == 5) {
                sb.append('-');
            }
            sb.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
        }
        return sb.toString();
    }
}
