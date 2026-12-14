package com.example.shop.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.example.shop.common.RspCode;
import com.example.shop.dto.LoginRequest;
import com.example.shop.dto.RegisterRequest;
import com.example.shop.entity.User;
import com.example.shop.exception.BizException;
import com.example.shop.repository.UserRepository;
import com.example.shop.security.JwtUtil;

// 規格：specs/001-auth/spec.md（AC-01～AC-04、AC-10）
@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtUtil jwtUtil;

    @Spy
    private PasswordEncoder encoder = new BCryptPasswordEncoder();

    @InjectMocks
    private AuthService authService;

    @Test
    @DisplayName("AC-01／AC-02 註冊的帳號一律是 USER（請求裡根本沒有 role 欄位可以填）；AC-10 密碼存 BCrypt")
    void registerIsAlwaysUser() {
        when(userRepository.existsByEmail("new@cornercafe.test")).thenReturn(false);
        when(jwtUtil.generateToken(anyString())).thenReturn("token");
        authService.register(new RegisterRequest("新會員", "New@CornerCafe.test ", "Secret123", "0912345678"));
        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture());
        assertEquals("USER", saved.getValue().getRole());
        assertEquals("new@cornercafe.test", saved.getValue().getEmail());
        assertNotEquals("Secret123", saved.getValue().getPassword());
        assertTrue(saved.getValue().getPassword().startsWith("$2"));
    }

    @Test
    @DisplayName("AC-03 Email 已經註冊過：409")
    void duplicateEmail() {
        when(userRepository.existsByEmail(any())).thenReturn(true);
        BizException ex = assertThrows(BizException.class,
                () -> authService.register(new RegisterRequest("某人", "user1@cornercafe.test", "Secret123", null)));
        assertEquals(RspCode.DUPLICATE_ERROR, ex.getRspCode());
    }

    @Test
    @DisplayName("AC-04 帳號不存在和密碼錯誤：都回 401，訊息一樣（不讓人猜出哪些 Email 註冊過）")
    void sameMessageForUnknownEmailAndWrongPassword() {
        User u = new User();
        u.setEmail("user1@cornercafe.test");
        u.setPassword(encoder.encode("User1234"));
        when(userRepository.findByEmail("user1@cornercafe.test")).thenReturn(Optional.of(u));
        when(userRepository.findByEmail("nobody@cornercafe.test")).thenReturn(Optional.empty());
        BizException wrongPassword = assertThrows(BizException.class,
                () -> authService.login(new LoginRequest("user1@cornercafe.test", "nope")));
        BizException unknown = assertThrows(BizException.class,
                () -> authService.login(new LoginRequest("nobody@cornercafe.test", "nope")));
        assertEquals(RspCode.UNAUTHORIZED, wrongPassword.getRspCode());
        assertEquals(wrongPassword.getMessage(), unknown.getMessage());
    }
}
