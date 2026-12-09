package com.narushi.auth;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;

/** Starts a login session for a user by setting the access and refresh cookies. Used by login and signup. */
@Component
public class AuthSessions {

    private final TokenService tokens;
    private final AuthCookies cookies;

    AuthSessions(TokenService tokens, AuthCookies cookies) {
        this.tokens = tokens;
        this.cookies = cookies;
    }

    public void start(User user, HttpServletResponse response) {
        cookies.write(response, tokens.issueAccessToken(user), tokens.issueRefreshToken(user));
    }
}
