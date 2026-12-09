package com.narushi.auth;

import com.narushi.common.ProblemResponses;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Someone logged in with an admin-issued temporary password may only read their account and set a new password
 * (ADR 0006).
 */
class PasswordChangeRequiredFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (mustChangePassword() && !isAllowed(request)) {
            ProblemResponses.write(
                    response, HttpStatus.FORBIDDEN, "PASSWORD_CHANGE_REQUIRED", "Please set a new password first");
            return;
        }
        chain.doFilter(request, response);
    }

    private static boolean mustChangePassword() {
        return SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken token
                && Boolean.TRUE.equals(token.getToken().getClaimAsBoolean(TokenService.PASSWORD_CHANGE_CLAIM));
    }

    private static boolean isAllowed(HttpServletRequest request) {
        String path = request.getRequestURI();
        return path.startsWith("/api/auth/")
                || (path.equals("/api/me") && "GET".equals(request.getMethod()))
                || path.equals("/api/me/password");
    }
}
