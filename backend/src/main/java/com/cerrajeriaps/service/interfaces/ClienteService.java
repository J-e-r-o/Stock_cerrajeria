package com.cerrajeriaps.service.interfaces;

import com.cerrajeriaps.dto.request.ClienteRequest;
import com.cerrajeriaps.dto.response.ClienteResponse;

import java.util.List;

public interface ClienteService {
    ClienteResponse create(ClienteRequest request);
    ClienteResponse update(Long id, ClienteRequest request);
    ClienteResponse findById(Long id);
    List<ClienteResponse> findAll();
    void delete(Long id);
}
