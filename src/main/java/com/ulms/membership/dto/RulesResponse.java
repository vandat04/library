package com.ulms.membership.dto;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class RulesResponse {
    private String settingKey;
    private String settingValue;
    private String dataType;
    private String description;
}
