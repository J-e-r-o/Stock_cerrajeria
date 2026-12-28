package com.cerrajeriaps.repository;

import com.cerrajeriaps.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User,Long> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    Optional<User> findByGoogleId(String googleId);
    Optional<User> findByPublicId(UUID publicId);

    /** In its own transaction: the one of a request that fails is undone. */
    @Modifying
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @Query("update User u set u.failedPasswords = u.failedPasswords + 1 where u.id = :id")
    void countFailedPassword(@Param("id") Long id);

    @Modifying
    @Transactional
    @Query("update User u set u.failedPasswords = 0 where u.id = :id and u.failedPasswords > 0")
    void clearFailedPasswords(@Param("id") Long id);
}
