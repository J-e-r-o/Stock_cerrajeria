package com.cerrajeriaps.controller;

import com.cerrajeriaps.entity.Imagen;
import com.cerrajeriaps.repository.ImagenRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.time.Duration;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/imagenes")
public class ImagenController {
    // nginx rejects bodies over 1 MB. The browser shrinks the photos, so they are far smaller
    private static final int MAX_BYTES = 1_000_000;

    private static final Logger log = LoggerFactory.getLogger(ImagenController.class);

    private final ImagenRepository repository;

    public ImagenController(ImagenRepository repository) {
        this.repository = repository;
    }

    @PostMapping(consumes = MediaType.IMAGE_JPEG_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ImagenResponse create(InputStream body) throws IOException {
        byte[] datos = body.readNBytes(MAX_BYTES + 1);
        if (datos.length > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.CONTENT_TOO_LARGE, "La imagen es demasiado pesada");
        }
        // Every JPEG starts with these bytes, whatever the Content-Type says
        if (datos.length < 3 || (datos[0] & 0xFF) != 0xFF || (datos[1] & 0xFF) != 0xD8 || (datos[2] & 0xFF) != 0xFF) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El archivo no es una imagen válida");
        }
        Imagen imagen = new Imagen();
        imagen.setDatos(datos);
        return new ImagenResponse("/api/v1/imagenes/" + repository.save(imagen).getId());
    }

    /** Without a session: an img tag cannot send the token. The id is random, so it cannot be guessed. */
    @GetMapping("/{id}")
    public ResponseEntity<byte[]> find(@PathVariable UUID id) {
        return repository.findById(id)
                .map(imagen -> ResponseEntity.ok()
                        .contentType(MediaType.IMAGE_JPEG)
                        .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable())
                        .body(imagen.getDatos()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Imagen no encontrada"));
    }

    /** Every night, the photos of articles that changed them or were never saved. */
    @Scheduled(cron = "0 30 3 * * *", zone = "America/Montevideo")
    public void deleteUnused() {
        int borradas = repository.deleteUnused();
        if (borradas > 0) log.info("Fotos sin uso borradas: {}", borradas);
    }

    public record ImagenResponse(String url) {}
}
