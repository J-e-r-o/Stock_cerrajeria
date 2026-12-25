package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.AlmacenRequest;
import com.cerrajeriaps.dto.response.AlmacenResponse;

import java.util.List;

public interface AlmacenService {
    AlmacenResponse create(AlmacenRequest request);
    AlmacenResponse update(Long id, AlmacenRequest request);
    AlmacenResponse findById(Long id);
    List<AlmacenResponse> findAll();
    void delete(Long id);
}
