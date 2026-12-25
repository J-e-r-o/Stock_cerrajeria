package com.cerrajeriaps;

import com.cerrajeriaps.dto.request.ArticuloCategoriaRequest;
import com.cerrajeriaps.dto.request.ArticuloProveedorRequest;
import com.cerrajeriaps.entity.Articulo;
import com.cerrajeriaps.entity.Categoria;
import com.cerrajeriaps.entity.Proveedor;
import com.cerrajeriaps.repository.ArticuloCategoriaRepository;
import com.cerrajeriaps.repository.ArticuloProveedorRepository;
import com.cerrajeriaps.repository.ArticuloRepository;
import com.cerrajeriaps.repository.CategoriaRepository;
import com.cerrajeriaps.repository.ProveedorRepository;
import com.cerrajeriaps.service.ArticuloCategoriaServiceImpl;
import com.cerrajeriaps.service.ArticuloProveedorServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ArticuloRelacionServicesTests {

    @Mock
    private ArticuloCategoriaRepository articuloCategoriaRepository;
    @Mock
    private ArticuloProveedorRepository articuloProveedorRepository;
    @Mock
    private ArticuloRepository articuloRepository;
    @Mock
    private CategoriaRepository categoriaRepository;
    @Mock
    private ProveedorRepository proveedorRepository;

    @InjectMocks
    private ArticuloCategoriaServiceImpl articuloCategoriaService;
    @InjectMocks
    private ArticuloProveedorServiceImpl articuloProveedorService;

    @Test
    void addsCategoryToArticle() {
        Articulo articulo = new Articulo();
        articulo.setId(10L);
        Categoria categoria = new Categoria();
        categoria.setId(20L);

        when(articuloRepository.findById(10L)).thenReturn(Optional.of(articulo));
        when(categoriaRepository.findById(20L)).thenReturn(Optional.of(categoria));
        when(articuloCategoriaRepository.save(any())).thenAnswer(invocation ->
                invocation.getArgument(0));

        ArticuloCategoriaRequest request = new ArticuloCategoriaRequest();
        request.setArticuloId(10L);
        request.setCategoriaId(20L);

        var response = articuloCategoriaService.add(request);

        assertEquals(10L, response.getArticuloId());
        assertEquals(20L, response.getCategoriaId());
        verify(articuloCategoriaRepository).save(any());
    }

    @Test
    void addsSupplierAndPurchasePriceToArticle() {
        Articulo articulo = new Articulo();
        articulo.setId(10L);
        Proveedor proveedor = new Proveedor();
        proveedor.setId(30L);

        when(articuloRepository.findById(10L)).thenReturn(Optional.of(articulo));
        when(proveedorRepository.findById(30L)).thenReturn(Optional.of(proveedor));
        when(articuloProveedorRepository.save(any())).thenAnswer(invocation ->
                invocation.getArgument(0));

        ArticuloProveedorRequest request = new ArticuloProveedorRequest();
        request.setArticuloId(10L);
        request.setProveedorId(30L);
        request.setPrecioCompra(new BigDecimal("99.50"));

        var response = articuloProveedorService.add(request);

        assertEquals(10L, response.getArticuloId());
        assertEquals(30L, response.getProveedorId());
        assertEquals(new BigDecimal("99.50"), response.getPrecioCompra());
        verify(articuloProveedorRepository).save(any());
    }
}
