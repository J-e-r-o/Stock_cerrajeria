package com.cerrajeriaps.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {
    private final JwtChannelInterceptor jwtChannelInterceptor;
    private final TaskScheduler messageBrokerTaskScheduler;
    private final SecurityConfig securityConfig;

    // Lazy: the scheduler is created by the same broker configuration this class customizes
    public WebSocketConfig(JwtChannelInterceptor jwtChannelInterceptor, @Lazy TaskScheduler messageBrokerTaskScheduler,
                           SecurityConfig securityConfig) {
        this.jwtChannelInterceptor = jwtChannelInterceptor;
        this.messageBrokerTaskScheduler = messageBrokerTaskScheduler;
        this.securityConfig = securityConfig;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOriginPatterns(securityConfig.allowedOrigins());
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // Heartbeats keep the connection open through nginx and detect dead ones
        registry.enableSimpleBroker("/topic")
                .setHeartbeatValue(new long[]{10_000, 10_000})
                .setTaskScheduler(messageBrokerTaskScheduler);
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(jwtChannelInterceptor);
    }
}
