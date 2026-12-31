package com.cerrajeriaps.controller;

import com.cerrajeriaps.dto.request.GoogleAccountRequest;
import com.cerrajeriaps.dto.request.UserRequest;
import com.cerrajeriaps.dto.response.LoginResponse;
import com.cerrajeriaps.dto.response.UserResponse;
import com.cerrajeriaps.service.interfaces.UserService;
import com.cerrajeriaps.validation.NewPassword;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/user")
public class UserController {

    @Autowired
    private UserService userService;

    @GetMapping
    public ResponseEntity<List<UserResponse>> findAll(Principal principal) {
        return ResponseEntity.ok(userService.findAll(principal.getName()));
    }

    @PostMapping("/create")
    public ResponseEntity<UserResponse> createUser(@Valid @RequestBody UserRequest dto, Principal principal) {
        userService.confirmIdentity(dto, principal.getName());
        // Here and not in the service: the one of ADMIN_PASSWORD, only for dev, is not checked
        if (dto.getName() != null && dto.getEmail() != null) {
            NewPassword.Validator.rejectPersonal(dto.getPassword(), dto.getName(), dto.getEmail());
        }
        UserResponse user = userService.createUser(dto);
        return new ResponseEntity<>(user, HttpStatus.CREATED);
    }

    @PutMapping("/me")
    public ResponseEntity<LoginResponse> updateCurrentUser(@Valid @RequestBody UserRequest userRequest, Principal principal) {
        return ResponseEntity.ok(userService.updateCurrentUser(userRequest, principal.getName()));
    }

    @DeleteMapping("/me/email")
    public ResponseEntity<Void> cancelPendingEmail(Principal principal) {
        userService.cancelPendingEmail(principal.getName());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/me/google")
    public ResponseEntity<LoginResponse> updateCurrentUserGoogle(@Valid @RequestBody GoogleAccountRequest request, Principal principal) {
        return ResponseEntity.ok(userService.updateCurrentUserGoogle(request, principal.getName()));
    }

    @DeleteMapping("/{publicId}/google")
    public ResponseEntity<Void> disconnectGoogle(@PathVariable UUID publicId) {
        userService.disconnectGoogle(publicId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{publicId}")
    public ResponseEntity<UserResponse> updateUser(@Valid @RequestBody UserRequest userRequest, @PathVariable UUID publicId, Principal principal) {
        UserResponse response = userService.updateUser(userRequest, publicId, principal.getName());
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{publicId}")
    public ResponseEntity<Void> deleteUser(@PathVariable UUID publicId, Principal principal) {
        userService.deleteUser(publicId, principal.getName());
        return ResponseEntity.noContent().build();
    }

}
