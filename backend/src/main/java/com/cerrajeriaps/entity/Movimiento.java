package com.cerrajeriaps.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Entity
@Table(name = "movimiento")
@Getter
@Setter
@NoArgsConstructor
@Check(constraints = """
        tipo IN ('entrada', 'venta', 'consumo', 'perdida', 'transferencia', 'ajuste')
        AND (canal IS NULL OR canal IN ('mostrador', 'mercado_libre', 'shopify'))
        AND (forma_pago IS NULL OR (tipo = 'venta' AND forma_pago IN ('efectivo', 'tarjeta')))
        AND (tipo = 'venta' OR (cliente_id IS NULL AND canal IS NULL AND nro_orden IS NULL))
        AND (
            (tipo = 'entrada' AND almacen_origen_id IS NULL AND almacen_destino_id IS NOT NULL)
            OR (tipo IN ('venta', 'consumo', 'perdida') AND almacen_origen_id IS NOT NULL AND almacen_destino_id IS NULL)
            OR (tipo = 'transferencia' AND almacen_origen_id IS NOT NULL AND almacen_destino_id IS NOT NULL AND almacen_origen_id <> almacen_destino_id)
            OR (tipo = 'ajuste' AND ((almacen_origen_id IS NULL) <> (almacen_destino_id IS NULL)))
        )
        """)
public class Movimiento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private OffsetDateTime fecha;

    @Column(nullable = false)
    private String tipo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "almacen_origen_id")
    private Almacen almacenOrigen;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "almacen_destino_id")
    private Almacen almacenDestino;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cliente_id")
    private Cliente cliente;

    private String canal;

    /** 'efectivo' or 'tarjeta'. Null in what is not a venta, and in the ones before V10. */
    @Column(name = "forma_pago")
    private String formaPago;

    @Column(name = "nro_orden")
    private String nroOrden;

    private String descripcion;

    /** Pesos per dollar of a purchase in dollars. Null: it was in pesos. */
    @Column(name = "cotizacion_dolar", precision = 10, scale = 4)
    private BigDecimal cotizacionDolar;

    /** Who registered it, copied: it has to remain after the user is deleted. Null in the ones before V2. */
    @Column(name = "usuario_nombre", updatable = false)
    private String usuarioNombre;

    @Column(name = "usuario_email", updatable = false)
    private String usuarioEmail;

    @PrePersist
    void asignarFechaSiFalta() {
        if (fecha == null) {
            fecha = OffsetDateTime.now();
        }
    }
}
