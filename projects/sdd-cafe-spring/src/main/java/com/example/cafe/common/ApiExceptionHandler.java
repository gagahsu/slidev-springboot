package com.example.cafe.common;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** 400 的格式：{@code { message, fields }}（spec §6、plan §2）。 */
@RestControllerAdvice
public class ApiExceptionHandler {

    // 跟 spec §6 一字不差。
    public static final String INVALID_MESSAGE = "資料格式不正確";

    public record ApiError(String message, Map<String, String> fields) {
    }

    @ExceptionHandler(FieldValidationException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ApiError handleFieldValidation(FieldValidationException e) {
        return new ApiError(INVALID_MESSAGE, e.getFields());
    }
}
