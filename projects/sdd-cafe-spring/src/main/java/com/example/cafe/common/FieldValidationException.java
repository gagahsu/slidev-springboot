package com.example.cafe.common;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/** 欄位檢查失敗：{@code fields} 是「欄位 → 錯誤訊息」，只列出有錯的欄位（spec §6）。 */
public class FieldValidationException extends RuntimeException {

    private final Map<String, String> fields;

    public FieldValidationException(Map<String, String> fields) {
        super("欄位檢查失敗：" + fields.keySet());
        this.fields = Collections.unmodifiableMap(new LinkedHashMap<>(fields));
    }

    public Map<String, String> getFields() {
        return fields;
    }
}
