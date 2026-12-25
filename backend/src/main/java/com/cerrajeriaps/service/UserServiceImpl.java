package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.UserResponse;
import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.exception.UserNotFoundException;
import com.cerrajeriaps.mapper.UserMapper;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.JwtService;
import com.cerrajeriaps.service.interfaces.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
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

    public UserServiceImpl(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public List<UserResponse> findAll() {
        return userRepository.findAll().stream().map(userMapper::toResponse).toList();
    }

    @Override
    public UserResponse createUser(UserRequest userRequest){
        // Checked here and not in UserRequest: updateUser accepts missing fields
        if (isBlank(userRequest.getName()) || isBlank(userRequest.getEmail()) || isBlank(userRequest.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nombre, email y contraseña son obligatorios");
        }
        if (this.userRepository.existsByEmail(userRequest.getEmail())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ya existe un usuario con ese email");
        }
        
        User user = userMapper.toEntity(userRequest);
        user.setPassword(this.passwordEncoder.encode(userRequest.getPassword()));

        try {
            user = this.userRepository.save(user);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Error saving the user " + e.getMessage());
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

        if (userRequest.getEmail() != null) {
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
        if (!isBlank(userRequest.getPassword()) && (isBlank(userRequest.getCurrentPassword())
                || !passwordEncoder.matches(userRequest.getCurrentPassword(), user.getPassword()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña actual es incorrecta");
        }
        // The email is the token subject: changing it here would log the user out
        userRequest.setEmail(null);
        user = update(user, userRequest);
        return new LoginResponse(jwtService.generateToken(user), user.getEmail(), user.getName(), null);
    }

    @Override
    public void deleteUser(UUID publicId){
        User user =  userRepository.findByPublicId(publicId).orElseThrow(()-> new UserNotFoundException("User not found."));
        userRepository.delete(user);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
