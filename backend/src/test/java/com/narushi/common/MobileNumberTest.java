package com.narushi.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class MobileNumberTest {

    @ParameterizedTest
    @ValueSource(
            strings = {
                "9876543210",
                "98765 43210",
                "+91 98765-43210",
                "+919876543210",
                "919876543210",
                "09876543210",
                " (+91) 98765 43210 "
            })
    void normalisesTheWaysPeopleTypeIndianMobileNumbers(String input) {
        assertThat(MobileNumber.normalise(input)).isEqualTo("+919876543210");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "12345", "5876543210", "98765432101", "+449876543210", "98765abc10"})
    void rejectsAnythingThatIsNotAnIndianMobileNumber(String input) {
        assertThatThrownBy(() -> MobileNumber.normalise(input)).isInstanceOf(IllegalArgumentException.class);
    }
}
