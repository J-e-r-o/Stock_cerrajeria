package com.cerrajeriaps.service;

import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.service.interfaces.JwtService;
import com.cerrajeriaps.service.interfaces.MailService;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.Objects;

@Service
@Slf4j
public class MailServiceImpl implements MailService {
    private static final String FOLDER = "correos/";
    private static final String SUBJECT_PREFIX = "Asunto:";

    private final JavaMailSender mailSender;
    private final JwtService jwtService;
    private final String from;
    private final String publicUrl;

    public MailServiceImpl(JavaMailSender mailSender,
                           JwtService jwtService,
                           @Value("${spring.mail.username}") String from,
                           @Value("${app.web-url}") String webUrl,
                           @Value("${app.web-port}") int webPort) {
        this.mailSender = mailSender;
        this.jwtService = jwtService;
        this.from = from;
        this.publicUrl = publicUrl(webUrl, webPort);
    }

    /** nginx serves the domain with HTTPS; a host with a port is the frontend itself, without HTTPS. */
    public static String publicUrl(String webUrl, int webPort) {
        if (webUrl.equals("localhost")) {
            return "http://localhost:" + webPort;
        }
        return (webUrl.contains(":") ? "http://" : "https://") + webUrl;
    }

    @Override
    public void sendInvitation(User user) {
        sendPasswordLink("invitacion.html", user, Duration.ofHours(72), "72 horas");
    }

    @Override
    public void sendSetupConfirmation(User user, String token) {
        send("confirmar-cuenta.html", user, user.getEmail(), "/configurar#" + token, "24 horas");
    }

    @Override
    public void sendEmailConfirmation(User user) {
        send("confirmar-email.html", user, user.getPendingEmail(),
                "/confirmar-email#" + jwtService.generateEmailChangeToken(user, false, Duration.ofHours(24)), "24 horas");
    }

    // Lasts longer than the confirmation: it also undoes a change that was already confirmed
    @Override
    public void sendEmailChangeNotice(User user) {
        send("cancelar-email.html", user, user.getEmail(),
                "/cancelar-email#" + jwtService.generateEmailChangeToken(user, true, Duration.ofDays(7)), "7 días");
    }

    // Without the new address: the previous one can be a mistake, of somebody else
    @Async
    @Override
    public void sendEmailChanged(User user, String previousEmail) {
        send("email-cambiado.html", user, previousEmail, "/login", "");
    }

    @Async
    @Override
    public void sendPasswordReset(User user) {
        sendPasswordLink("recuperar.html", user, Duration.ofMinutes(30), "30 minutos");
    }

    private void sendPasswordLink(String template, User user, Duration validity, String validityText) {
        send(template, user, user.getEmail(),
                "/restablecer#" + jwtService.generatePasswordLinkToken(user, validity), validityText);
    }

    /** The token of the path goes after the #, so it never reaches server logs. */
    private void send(String template, User user, String to, String path, String validityText) {
        if (from.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "El envío de correos no está configurado");
        }
        String link = publicUrl + path;
        try {
            // First line of the template: "Asunto: ..."; the rest is the body
            String[] parts = read(template).split("\\R", 2);
            String subject = parts[0].substring(SUBJECT_PREFIX.length()).trim();
            String html = read("base.html")
                    .replace("{{estilos}}", read("estilos.css"))
                    .replace("{{contenido}}", parts[1]);
            Map<String, String> values = Map.of("nombre", user.getName(), "email", user.getEmail(),
                    "emailNuevo", Objects.requireNonNullElse(user.getPendingEmail(), ""),
                    "enlace", link, "vencimiento", validityText);
            for (Map.Entry<String, String> value : values.entrySet()) {
                html = html.replace("{{" + value.getKey() + "}}", HtmlUtils.htmlEscape(value.getValue(), "UTF-8"));
            }

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(from, "Cerrajería Punta Shopping");
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(subject + "\n\n" + link, html);
            helper.addInline("logo", new ClassPathResource(FOLDER + "logo.png"));
            mailSender.send(message);
        } catch (MailException | MessagingException | IOException e) {
            log.error("Could not send {}", template, e);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "No se pudo enviar el correo");
        }
    }

    private static String read(String file) throws IOException {
        return new ClassPathResource(FOLDER + file).getContentAsString(StandardCharsets.UTF_8);
    }
}
