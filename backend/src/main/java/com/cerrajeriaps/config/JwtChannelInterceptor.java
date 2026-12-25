package com.cerrajeriaps.config;

import com.cerrajeriaps.service.JwtServiceImpl;
import io.jsonwebtoken.JwtException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

@Component
@Slf4j
public class JwtChannelInterceptor implements ChannelInterceptor {

    private final JwtServiceImpl jwtService;
    private final UserDetailsService userDetailsService;

    public JwtChannelInterceptor(JwtServiceImpl jwtService, UserDetailsService userDetailsService) {
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
    }

    /** Clients only listen: they connect with a valid token and subscribe, they never send. */
    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getMessageType() == null) {
            return message;
        }

        switch (accessor.getMessageType()) {
            case CONNECT -> accessor.setUser(authenticate(accessor.getFirstNativeHeader("Authorization")));
            case SUBSCRIBE -> {
                if (accessor.getUser() == null) {
                    throw new AccessDeniedException("Not authenticated");
                }
            }
            case MESSAGE -> throw new AccessDeniedException("Clients cannot send messages");
            default -> { }
        }
        return message;
    }

    private Authentication authenticate(String authHeader) {
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            try {
                UserDetails userDetails = userDetailsService.loadUserByUsername(jwtService.extractUsername(token));
                if (jwtService.isTokenValid(token, userDetails)) {
                    return new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                }
            } catch (JwtException | IllegalArgumentException | UsernameNotFoundException e) {
                log.warn("WebSocket connection rejected: {}", e.getMessage());
            }
        }
        throw new AccessDeniedException("Invalid token");
    }
}
