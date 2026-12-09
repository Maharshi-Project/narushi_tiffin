package com.narushi.payment;

import org.springframework.data.jpa.repository.JpaRepository;

interface PaymentSettingsRepository extends JpaRepository<PaymentSettings, Short> {}
