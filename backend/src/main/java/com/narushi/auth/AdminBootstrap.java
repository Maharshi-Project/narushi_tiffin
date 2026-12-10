package com.narushi.auth;

import com.narushi.common.MobileNumber;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates the first admin from ADMIN_BOOTSTRAP_* settings, only while no admin exists. The password must be changed
 * at first login. Admins are never created through public signup (ADR 0006).
 */
@Component
class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final AuthProperties properties;

    AdminBootstrap(UserRepository users, PasswordEncoder passwordEncoder, AuthProperties properties) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.properties = properties;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        AuthProperties.BootstrapAdmin admin = properties.bootstrapAdmin();
        if (admin == null || !admin.isConfigured() || users.existsByRole(Role.ADMIN)) {
            return;
        }
        String mobile = MobileNumber.normalise(admin.mobile());
        String name = admin.fullName() == null || admin.fullName().isBlank() ? "Admin" : admin.fullName();
        users.save(new User(mobile, name, passwordEncoder.encode(admin.password()), Role.ADMIN, true));
        log.info("Created first admin {} — the password must be changed at first login", mobile);
    }
}
