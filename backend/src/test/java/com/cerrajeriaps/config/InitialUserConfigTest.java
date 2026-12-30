package com.cerrajeriaps.config;

import com.cerrajeriaps.repository.UserRepository;
import com.cerrajeriaps.service.interfaces.UserService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class InitialUserConfigTest {

    private final UserRepository userRepository = mock(UserRepository.class);
    private final UserService userService = mock(UserService.class);

    private void start(String name, String email, String password) throws Exception {
        new InitialUserConfig().initialUser(userRepository, userService, name, email, password).run(null);
    }

    @Test
    void blankValuesPreventStartup() {
        assertThrows(IllegalStateException.class, () -> start("", "admin@test.com", "secret"));
        assertThrows(IllegalStateException.class, () -> start("Admin", "", "secret"));
        assertThrows(IllegalStateException.class, () -> start("Admin", "admin@test.com", " "));
    }

    @Test
    void createsConfiguredUserOnlyWhenThereAreNone() throws Exception {
        start("Admin", "admin@test.com", "secret");
        verify(userService).createUser(argThat(u -> u.getName().equals("Admin")
                && u.getEmail().equals("admin@test.com") && u.getPassword().equals("secret") && u.getAdmin()));

        clearInvocations(userService);
        when(userRepository.count()).thenReturn(1L);
        start("Admin", "admin@test.com", "secret");
        verify(userService, never()).createUser(any());
    }
}
