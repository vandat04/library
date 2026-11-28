package com.ulms.payment.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class BatchPayFineRequest {
    private List<Long> fineIds;
    private Byte paymentMethod; // 1: CASH, 2: VNPAY
}
