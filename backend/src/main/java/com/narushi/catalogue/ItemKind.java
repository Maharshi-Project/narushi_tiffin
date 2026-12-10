package com.narushi.catalogue;

/**
 * What a catalogue item is (BUSINESS_RULES §3). Sabji and dal are dishes; bread and rice are bases. A pair is one dish
 * plus one base: pair 1 of every tiffin is a sabji or dal + a bread, pair 2 of a Full is a dal + a rice (§4).
 */
public enum ItemKind {
    SABJI,
    DAL,
    BREAD,
    RICE,
    EXTRA;

    public boolean isDish() {
        return this == SABJI || this == DAL;
    }

    public boolean isBase() {
        return this == BREAD || this == RICE;
    }
}
