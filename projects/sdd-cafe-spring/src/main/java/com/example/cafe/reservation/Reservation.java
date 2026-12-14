package com.example.cafe.reservation;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import com.fasterxml.jackson.annotation.JsonFormat;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** 訂位 {@code reservations}（spec §5）。JSON 欄位名稱照 spec §6。 */
@Entity
@Table(name = "reservations")
public class Reservation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String phone;

    @Column(name = "reserve_date", nullable = false)
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate reserveDate;

    @Column(name = "reserve_time", nullable = false)
    @JsonFormat(pattern = "HH:mm")
    private LocalTime reserveTime;

    @Column(nullable = false)
    private int people;

    @Column(length = 200)
    private String note;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected Reservation() {
    }

    public Reservation(String name, String phone, LocalDate reserveDate, LocalTime reserveTime, int people,
            String note, LocalDateTime createdAt) {
        this.name = name;
        this.phone = phone;
        this.reserveDate = reserveDate;
        this.reserveTime = reserveTime;
        this.people = people;
        this.note = note;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getPhone() {
        return phone;
    }

    public LocalDate getReserveDate() {
        return reserveDate;
    }

    public LocalTime getReserveTime() {
        return reserveTime;
    }

    public int getPeople() {
        return people;
    }

    public String getNote() {
        return note;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
