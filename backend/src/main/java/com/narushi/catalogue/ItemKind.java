package com.narushi.catalogue;

/** What a catalogue item is (BUSINESS_RULES §3). Sabji and dal are dishes; a pair is one dish plus one base. */
public enum ItemKind {
    SABJI,
    DAL,
    BASE,
    EXTRA;

    public boolean isDish() {
        return this == SABJI || this == DAL;
    }
}
