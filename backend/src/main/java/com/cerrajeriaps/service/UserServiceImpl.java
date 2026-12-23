package com.cerrajeriaps.service;

import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.dto.response.UserResponse;
import com.cerrajeriaps.entity.User;
import com.cerrajeriaps.exception.UserNotFoundException;
import com.cerrajeriaps.mapper.UserMapper;
import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Service
public class UserServiceImpl implements UserService {
    private final UserRepository userRepository;

    @Autowired
    private UserMapper userMapper;

    @Autowired
    private PasswordEncoder passwordEncoder;

    public UserServiceImpl(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public UserResponse createUser(UserRequest userRequest){
        if (this.userRepository.existsByEmail(userRequest.getEmail())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "User with email " + userRequest.getEmail() + " already exists");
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
        if (userRequest.getName() != null) {
            user.setName(userRequest.getName());
        }

        if (userRequest.getEmail() != null) {
            user.setEmail(userRequest.getEmail());
        }

        if (userRequest.getPassword() != null && !userRequest.getPassword().isBlank()) {
            user.setPassword(passwordEncoder.encode(userRequest.getPassword()));
        }

        userRepository.save(user);
        return userMapper.toResponse(user);
    }

    @Override
    public void deleteUser(UUID publicId){
        User user =  userRepository.findByPublicId(publicId).orElseThrow(()-> new UserNotFoundException("User not found."));
        userRepository.delete(user);
    }

}
