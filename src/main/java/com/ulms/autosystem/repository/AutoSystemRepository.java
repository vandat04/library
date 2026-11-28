package com.ulms.autosystem.repository;

import com.ulms.autosystem.entity.AutoSystem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AutoSystemRepository extends JpaRepository<AutoSystem, Long> {
    Optional<AutoSystem> findByTaskCode(String taskCode);
    boolean existsByTaskCode(String taskCode);
    List<AutoSystem> findByIsEnabledTrue();
}
