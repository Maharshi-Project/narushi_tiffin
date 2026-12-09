package com.narushi.customer;

import com.narushi.auth.Passwords;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

record SignupRequest(
        @NotBlank(message = "Enter your full name") @Size(max = 120)
        String fullName,

        @NotBlank(message = "Enter your mobile number") String mobile,

        @NotBlank(message = "Choose a password")
        @Size(min = Passwords.MIN_LENGTH, max = Passwords.MAX_LENGTH, message = "Use 8 to 72 characters")
        String password,

        @NotNull(message = "Enter your address") @Valid AddressFields address) {}
