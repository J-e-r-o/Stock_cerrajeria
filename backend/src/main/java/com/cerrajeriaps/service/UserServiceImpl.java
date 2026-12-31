package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.GoogleAccountRequest;
import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.UserResponse;
import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.exception.UserNotFoundException;
import com.cerrajeriaps.mapper.UserMapper;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.GoogleService;
import com.cerrajeriaps.service.interfaces.JwtService;
import com.cerrajeriaps.service.interfaces.MailService;
import com.cerrajeriaps.service.interfaces.UserService;
import com.cerrajeriaps.validation.NewPassword;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class UserServiceImpl implements UserService {
    private final UserRepository userRepository;

    @Autowired
    private UserMapper userMapper;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private MailService mailService;

    @Autowired
    private GoogleService googleService;

    public UserServiceImpl(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public List<UserResponse> findAll(String currentEmail) {
        List<UserResponse> users = userRepository.findAll().stream().map(userMapper::toResponse).toList();
        boolean admin = users.stream().anyMatch(user -> user.isAdmin() && user.getEmail().equals(currentEmail));
        if (!admin) {
            users.stream().filter(user -> !user.getEmail().equals(currentEmail)).forEach(user -> user.setPendingEmail(null));
        }
        return users;
    }

    // Transactional: if the invitation cannot be sent, the user is not created and can be added again
    @Override
    @Transactional
    public UserResponse createUser(UserRequest userRequest){
        // Checked here and not in UserRequest: updateUser accepts missing fields
        if (isBlank(userRequest.getName()) || isBlank(userRequest.getEmail())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nombre y email son obligatorios");
        }
        if (this.userRepository.existsByEmail(userRequest.getEmail())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ya existe un usuario con ese email");
        }
        
        User user = userMapper.toEntity(userRequest);
        // Without a password, nobody knows this random one: the user chooses theirs, or Google, from the invitation
        boolean invite = isBlank(userRequest.getPassword());
        user.setPassword(this.passwordEncoder.encode(invite ? UUID.randomUUID().toString() : userRequest.getPassword()));
        user.setHasPassword(!invite);
        user.setAdmin(Boolean.TRUE.equals(userRequest.getAdmin()));

        try {
            user = this.userRepository.save(user);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo guardar el usuario", e);
        }

        if (invite) {
            mailService.sendInvitation(user);
        }

        return userMapper.toResponse(user);

    }

    @Override
    public UserResponse updateUser(UserRequest userRequest, UUID publicId, String currentEmail){
        // Otherwise any user could enter with the account of another, or skip the current password in their own
        if (userRequest.getPassword() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña solo la puede cambiar su dueño, desde Ajustes");
        }
        User user = userRepository.findByPublicId(publicId).orElseThrow(()-> new UserNotFoundException("User not found."));
        String previousEmail = user.getEmail();
        boolean emailChanges = userRequest.getEmail() != null && !userRequest.getEmail().equals(previousEmail);
        boolean adminChanges = userRequest.getAdmin() != null && userRequest.getAdmin() != user.isAdmin();
        if (userRequest.getAdmin() != null) {
            // With this and deleteUser there is always an admin left
            // shortcut: two admins that remove each other at the same moment leave none, lock the table if it ever happens
            if (!userRequest.getAdmin() && user.getEmail().equals(currentEmail)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "No puede dejar de ser administrador por su cuenta. Debe cambiarlo otro administrador.");
            }
            user.setAdmin(userRequest.getAdmin());
        }
        if (emailChanges || adminChanges) {
            confirmIdentity(userRequest, currentEmail);
        }
        user = update(user, userRequest);
        if (emailChanges) {
            mailService.sendEmailChanged(user, previousEmail);
        }
        return userMapper.toResponse(user);
    }

    @Override
    public void confirmIdentity(UserRequest userRequest, String currentEmail) {
        confirmIdentity(userRepository.findByEmail(currentEmail).orElseThrow(() -> new UserNotFoundException("User not found.")), userRequest);
    }

    private void confirmIdentity(User user, UserRequest userRequest) {
        if (user.isHasPassword()) {
            checkPassword(user, userRequest.getCurrentPassword());
        } else {
            checkGoogle(user, userRequest.getGoogleCredential());
        }
    }

    private User update(User user, UserRequest userRequest) {
        if (userRequest.getName() != null) {
            if (userRequest.getName().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El nombre es obligatorio");
            }
            user.setName(userRequest.getName());
        }

        if (userRequest.getEmail() != null && !userRequest.getEmail().equals(user.getEmail())) {
            checkNewEmail(userRequest.getEmail());
            user.setEmail(userRequest.getEmail());
            user.setPendingEmail(null);
        }

        if (userRequest.getPassword() != null && !userRequest.getPassword().isBlank()) {
            NewPassword.Validator.rejectPersonal(userRequest.getPassword(), user.getName(), user.getEmail());
            user.setPassword(passwordEncoder.encode(userRequest.getPassword()));
            user.setHasPassword(true);
            userRepository.clearFailedPasswords(user.getId());
        }

        return userRepository.save(user);
    }

    private void checkNewEmail(String email) {
        if (email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El email es obligatorio");
        }
        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ya existe un usuario con ese email");
        }
    }

    // Transactional: if a mail cannot be sent, nothing changes and it can be asked for again
    @Override
    @Transactional
    public LoginResponse updateCurrentUser(UserRequest userRequest, String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new UserNotFoundException("User not found."));
        // With the email, whoever finds an open session could ask for a new password and keep the account
        String newEmail = userRequest.getEmail();
        boolean passwordChanges = !isBlank(userRequest.getPassword());
        if (newEmail != null || passwordChanges) {
            confirmIdentity(user, userRequest);
        }
        userRequest.setEmail(null);
        user = update(user, userRequest);
        if (newEmail != null) {
            requestEmailChange(user, newEmail);
        }
        LoginResponse response = newSession(user);
        if (!passwordChanges) {
            // Otherwise a stolen session could renew itself forever
            response.setToken(null);
        }
        return response;
    }

    private void requestEmailChange(User user, String newEmail) {
        if (newEmail.equals(user.getEmail())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ese ya es su email");
        }
        checkNewEmail(newEmail);
        user.setPendingEmail(newEmail);
        userRepository.save(user);
        mailService.sendEmailConfirmation(user);
        mailService.sendEmailChangeNotice(user);
    }

    @Override
    public void cancelPendingEmail(String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new UserNotFoundException("User not found."));
        user.setPendingEmail(null);
        userRepository.save(user);
    }

    @Override
    public void confirmEmail(String token) {
        JwtService.EmailChange change = readEmailChange(token, false);
        User user = userRepository.findByPublicId(change.publicId())
                .filter(found -> change.from().equals(found.getEmail()) && change.to().equals(found.getPendingEmail()))
                .orElseThrow(UserServiceImpl::usedLink);
        applyEmail(user, change.to());
    }

    @Override
    public void cancelEmail(String token) {
        JwtService.EmailChange change = readEmailChange(token, true);
        User user = userRepository.findByPublicId(change.publicId()).orElseThrow(UserServiceImpl::usedLink);
        if (change.to().equals(user.getPendingEmail())) {
            user.setPendingEmail(null);
            userRepository.save(user);
        } else if (change.to().equals(user.getEmail())) {
            applyEmail(user, change.from());
        } else {
            throw usedLink();
        }
    }

    // Checked again: another user may have taken the email since the mail was sent
    private void applyEmail(User user, String email) {
        checkNewEmail(email);
        user.setEmail(email);
        user.setPendingEmail(null);
        userRepository.save(user);
    }

    private JwtService.EmailChange readEmailChange(String token, boolean cancel) {
        try {
            return jwtService.readEmailChange(token, cancel);
        } catch (ExpiredJwtException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El plazo de este enlace ya venció.");
        } catch (JwtException | IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El enlace no es válido.");
        }
    }

    private static ResponseStatusException usedLink() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Este enlace ya no sirve: el cambio se confirmó o se canceló.");
    }

    @Override
    public LoginResponse updateCurrentUserGoogle(GoogleAccountRequest request, String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new UserNotFoundException("User not found."));
        // Without a password it always fails, and has to: disconnecting Google would leave no way to enter
        checkPassword(user, request.getCurrentPassword());
        String googleId = request.getCredential() == null ? null : googleService.accountId(request.getCredential());
        if (googleId != null && userRepository.findByGoogleId(googleId)
                .filter(other -> !other.getId().equals(user.getId())).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esa cuenta de Google ya está conectada a otro usuario");
        }
        user.setGoogleId(googleId);
        return newSession(userRepository.save(user));
    }

    @Override
    public void disconnectGoogle(UUID publicId) {
        User user = userRepository.findByPublicId(publicId).orElseThrow(() -> new UserNotFoundException("User not found."));
        user.setGoogleId(null);
        userRepository.save(user);
    }

    private void checkPassword(User user, String currentPassword) {
        if (user.passwordBlocked()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Su contraseña se bloqueó por demasiados intentos. "
                    + "Cierre la sesión y elija otra desde «¿Olvidó su contraseña?»");
        }
        if (isBlank(currentPassword) || !passwordEncoder.matches(currentPassword, user.getPassword())) {
            userRepository.countFailedPassword(user.getId());
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña actual es incorrecta");
        }
        userRepository.clearFailedPasswords(user.getId());
    }

    private void checkGoogle(User user, String credential) {
        if (isBlank(credential) || !googleService.accountId(credential).equals(user.getGoogleId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Confirme con la cuenta de Google que tiene conectada");
        }
    }

    private LoginResponse newSession(User user) {
        return new LoginResponse(jwtService.generateToken(user), user.getEmail(), user.getName(), null,
                user.getGoogleId() != null, user.isHasPassword());
    }

    @Override
    public void deleteUser(UUID publicId, String currentEmail){
        User user =  userRepository.findByPublicId(publicId).orElseThrow(()-> new UserNotFoundException("User not found."));
        if (user.getEmail().equals(currentEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No puede eliminar su propio usuario");
        }
        userRepository.delete(user);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
