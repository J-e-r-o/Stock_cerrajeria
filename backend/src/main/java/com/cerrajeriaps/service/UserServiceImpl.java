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
    public List<UserResponse> findAll() {
        return userRepository.findAll().stream().map(userMapper::toResponse).toList();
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
        // Without a password, nobody knows this random one: the user chooses theirs from the invitation
        boolean invite = isBlank(userRequest.getPassword());
        user.setPassword(this.passwordEncoder.encode(invite ? UUID.randomUUID().toString() : userRequest.getPassword()));

        try {
            user = this.userRepository.save(user);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Error saving the user " + e.getMessage());
        }

        if (invite) {
            mailService.sendInvitation(user);
        }

        return userMapper.toResponse(user);

    }

    @Override
    public UserResponse updateUser(UserRequest userRequest, UUID publicId){
        User user = userRepository.findByPublicId(publicId).orElseThrow(()-> new UserNotFoundException("User not found."));
        return userMapper.toResponse(update(user, userRequest));
    }

    private User update(User user, UserRequest userRequest) {
        if (userRequest.getName() != null) {
            if (userRequest.getName().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El nombre es obligatorio");
            }
            user.setName(userRequest.getName());
        }

        if (userRequest.getEmail() != null && !userRequest.getEmail().equals(user.getEmail())) {
            if (userRequest.getEmail().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El email es obligatorio");
            }
            if (userRepository.existsByEmail(userRequest.getEmail())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ya existe un usuario con ese email");
            }
            user.setEmail(userRequest.getEmail());
        }

        if (userRequest.getPassword() != null && !userRequest.getPassword().isBlank()) {
            user.setPassword(passwordEncoder.encode(userRequest.getPassword()));
        }

        return userRepository.save(user);
    }

    @Override
    public LoginResponse updateCurrentUser(UserRequest userRequest, String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new UserNotFoundException("User not found."));
        if (!isBlank(userRequest.getPassword())) {
            checkPassword(user, userRequest.getCurrentPassword());
        }
        // The email is the token subject: changing it here would log the user out
        userRequest.setEmail(null);
        user = update(user, userRequest);
        return newSession(user);
    }

    @Override
    public LoginResponse updateCurrentUserGoogle(GoogleAccountRequest request, String email) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new UserNotFoundException("User not found."));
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
        if (isBlank(currentPassword) || !passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña actual es incorrecta");
        }
    }

    private LoginResponse newSession(User user) {
        return new LoginResponse(jwtService.generateToken(user), user.getEmail(), user.getName(), null,
                user.getGoogleId() != null);
    }

    @Override
    public void deleteUser(UUID publicId, String currentEmail){
        User user =  userRepository.findByPublicId(publicId).orElseThrow(()-> new UserNotFoundException("User not found."));
        if (user.getEmail().equals(currentEmail)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No podés eliminar tu propio usuario");
        }
        userRepository.delete(user);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
