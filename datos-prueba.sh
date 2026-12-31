#!/usr/bin/env bash
# Carga datos de prueba por la API: almacenes, proveedores, categorías, clientes, artículos y movimientos de los últimos meses.
# Todos los códigos empiezan con PRU-, para reconocerlos. El backend tiene que estar levantado.
#
#   ./datos-prueba.sh                                  usa ADMIN_EMAIL, ADMIN_PASSWORD y SERVER_PORT de .env
#   ADMIN_EMAIL=.. ADMIN_PASSWORD=.. ./datos-prueba.sh http://localhost:8080
set -euo pipefail
cd "$(dirname "$0")"

# Sin "source": un .env puede tener espacios o símbolos que bash interpretaría
del_env() { [ -f .env ] && sed -n "s/^$1=//p" .env | tail -1 | tr -d '\r' | sed -E "s/^(['\"])(.*)\1$/\2/" || true; }
error() { echo "Error: $*" >&2; exit 1; }

EMAIL=${ADMIN_EMAIL:-$(del_env ADMIN_EMAIL)}
CLAVE=${ADMIN_PASSWORD:-$(del_env ADMIN_PASSWORD)}
PUERTO=$(del_env SERVER_PORT)
API=${1:-http://localhost:${PUERTO:-8080}}/api/v1
TOKEN=
[ -n "$EMAIL" ] && [ -n "$CLAVE" ] || error "faltan ADMIN_EMAIL y ADMIN_PASSWORD, en .env o como variables."

# api MÉTODO RUTA [JSON]: imprime la respuesta, o corta mostrando el error. Los datos van por stdin: así la clave no se ve en "ps"
api() {
  local respuesta estado
  respuesta=$(printf '%s' "${3:-}" | curl -sS -X "$1" "$API$2" -w '\n%{http_code}' \
    -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' --data-binary @-) || error "no se pudo conectar con $API."
  estado=${respuesta##*$'\n'}
  respuesta=${respuesta%$'\n'*}
  [[ $estado == 2* ]] || error "$1 $2 respondió $estado. $respuesta"
  printf '%s' "$respuesta"
}
numero() { grep -oE "\"$1\":[0-9.]+" | head -1 | cut -d: -f2; }
crear() { api POST "$1" "$2" | numero id; }
json() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }

TOKEN=$(api POST /auth/login "{\"email\":\"$(json "$EMAIL")\",\"password\":\"$(json "$CLAVE")\"}" | sed -E 's/.*"token":"([^"]+)".*/\1/')

EXISTENTES=$(api GET /almacenes)
[[ $EXISTENTES != *'"PRU-'* ]] || error "los datos de prueba ya están cargados (hay almacenes PRU-). No se cambió nada."

echo "Almacenes, proveedores, categorías y clientes..."
almacen() { crear /almacenes "{\"codigo\":\"PRU-$1\",\"nombre\":\"$2\",\"descripcion\":\"$3\",\"estado\":\"activo\"}"; }
LOCAL=$(almacen LOCAL "Local" "Mostrador y exhibición")
DEPOSITO=$(almacen DEPOSITO "Depósito" "Reserva de mercadería")
CAMIONETA=$(almacen CAMIONETA "Camioneta" "Para trabajos a domicilio")

proveedor() { crear /proveedores "{\"nombre\":\"$1\",\"contacto\":\"$2\",\"email\":\"$3\",\"plazoEntregaDias\":$4,\"estado\":\"activo\"}"; }
YALE=$(proveedor "Distribuidora Yale (prueba)" "Marta" "yale@example.com" 7)
LLAVES=$(proveedor "Llaves del Este (prueba)" "Raúl" "llaves@example.com" 3)
AUTOS=$(proveedor "Autokey Import (prueba)" "Sofía" "autokey@example.com" 20)

categoria() { crear /categorias "{\"codigo\":\"PRU-$1\",\"nombre\":\"$2\",\"categoriaPadreId\":${3:-null}}"; }
CERRADURAS=$(categoria CER "Cerraduras")
CILINDROS=$(categoria CIL "Cilindros" "$CERRADURAS")
CANDADOS=$(categoria CAN "Candados")
CRUDAS=$(categoria LLA "Llaves")
AUTO=$(categoria AUT "Llaves de auto")
ACCESORIOS=$(categoria ACC "Accesorios")

for cliente in "Edificio Las Gaviotas" "Inmobiliaria del Puerto" "Hotel Península"; do
  crear /clientes "{\"nombre\":\"$cliente (prueba)\",\"email\":\"cliente@example.com\",\"estado\":\"activo\"}" > /dev/null
done

echo "Artículos..."
declare -A ID PRECIO
# código | nombre | marca | costo | stock inicial | mínimo | almacén | proveedor | categoría | estado
while IFS='|' read -r sku nombre marca costo stock minimo almacen proveedor categoria estado; do
  respuesta=$(api POST /articulos "{\"sku\":\"PRU-$sku\",\"nombre\":\"$nombre\",\"marca\":\"$marca\",\"ultimoPrecioCompra\":$costo,\"stockMinimo\":$minimo,\"estado\":\"$estado\",\"almacenInicialId\":$almacen,\"stockInicial\":$stock,\"proveedorIds\":[$proveedor],\"categoriaIds\":[$categoria]}")
  ID[$sku]=$(numero id <<< "$respuesta")
  PRECIO[$sku]=$(numero precioVentaEfectivo <<< "$respuesta")
done <<DATOS
001|Cerradura de embutir 1080|Yale|1450|14|4|$LOCAL|$YALE|$CERRADURAS|activo
002|Cerradura de seguridad 505|Kallay|1890|9|3|$LOCAL|$YALE|$CERRADURAS|activo
003|Cerrojo de sobreponer|Trabex|2300|5|2|$DEPOSITO|$YALE|$CERRADURAS|activo
004|Cerradura digital con huella|Yale|8900|3|2|$LOCAL|$YALE|$CERRADURAS|activo
005|Cilindro europerfil 60mm|Yale|620|25|8|$DEPOSITO|$YALE|$CILINDROS|activo
006|Cilindro europerfil 70mm|Yale|690|12|6|$DEPOSITO|$YALE|$CILINDROS|activo
007|Candado de bronce 40mm|Yale|480|30|10|$LOCAL|$YALE|$CANDADOS|activo
008|Candado de bronce 60mm|Yale|790|18|6|$LOCAL|$YALE|$CANDADOS|activo
009|Candado para bicicleta|Onguard|1150|7|5|$LOCAL|$YALE|$CANDADOS|activo
010|Llave cruda YA1|JMA|22|400|100|$LOCAL|$LLAVES|$CRUDAS|activo
011|Llave cruda doble paleta|JMA|38|220|60|$LOCAL|$LLAVES|$CRUDAS|activo
012|Llave cruda tubular|JMA|65|45|30|$LOCAL|$LLAVES|$CRUDAS|activo
013|Llave codificada VW|Autokey|1600|6|4|$CAMIONETA|$AUTOS|$AUTO|activo
014|Llave codificada Chevrolet|Autokey|1550|4|3|$CAMIONETA|$AUTOS|$AUTO|activo
015|Carcasa de telemando 3 botones|Autokey|420|10|5|$CAMIONETA|$AUTOS|$AUTO|activo
016|Control de garage 433MHz|PPA|540|16|6|$LOCAL|$AUTOS|$ACCESORIOS|activo
017|Pila CR2032|Duracell|48|80|40|$LOCAL|$LLAVES|$ACCESORIOS|activo
018|Lubricante en grafito|Abus|190|3|5|$LOCAL|$LLAVES|$ACCESORIOS|activo
019|Mirilla de puerta 180 grados|Yale|260|0|3|$LOCAL|$YALE|$ACCESORIOS|activo
020|Cerradura modelo viejo|Star|700|2|0|$DEPOSITO|$YALE|$CERRADURAS|inactivo
DATOS

echo "Movimientos..."
# movimiento DÍAS_ATRÁS TIPO "campos extra" SKU:CANTIDAD[:PRECIO]...
movimiento() {
  local fecha lineas='' linea sku cantidad precio
  fecha=$(date -d "-$1 days" -Iseconds)
  for linea in "${@:4}"; do
    IFS=: read -r sku cantidad precio <<< "$linea"
    [ "$2" != venta ] || precio=${PRECIO[$sku]}
    lineas+="${lineas:+,}{\"articuloId\":${ID[$sku]},\"cantidad\":$cantidad,\"precioUnitario\":${precio:-null}}"
  done
  api POST /movimientos "{\"fecha\":\"$fecha\",\"tipo\":\"$2\",$3,\"lineas\":[$lineas]}" > /dev/null
}
venta() { movimiento "$1" venta "\"almacenOrigenId\":$2,\"canal\":\"$3\"${4:+,\"nroOrden\":\"$4\"}" "${@:5}"; }

movimiento 80 entrada "\"almacenDestinoId\":$DEPOSITO,\"descripcion\":\"Remito 1043\"" 001:10:1450 007:20:480
movimiento 75 transferencia "\"almacenOrigenId\":$DEPOSITO,\"almacenDestinoId\":$LOCAL,\"descripcion\":\"Reposición del local\"" 005:12 006:6 003:3
movimiento 74 transferencia "\"almacenOrigenId\":$LOCAL,\"almacenDestinoId\":$CAMIONETA" 001:2 010:50 017:10
venta 70 "$LOCAL" mostrador "" 010:35 011:20
venta 62 "$LOCAL" mostrador "" 001:2 005:2
venta 55 "$LOCAL" mercado_libre "PRU-ML-2001" 007:4
venta 48 "$LOCAL" mostrador "" 010:60 012:8 017:12
movimiento 45 consumo "\"almacenOrigenId\":$CAMIONETA,\"descripcion\":\"Cambio de cerradura a domicilio\"" 001:1 010:4
venta 40 "$LOCAL" shopify "PRU-SH-311" 004:1
venta 33 "$LOCAL" mostrador "" 002:3 008:4
venta 27 "$CAMIONETA" mostrador "" 013:3 015:4
movimiento 25 entrada "\"almacenDestinoId\":$LOCAL,\"descripcion\":\"Remito 1101\"" 010:150:22 016:6:540
venta 20 "$LOCAL" mostrador "" 010:80 011:45 017:15
venta 15 "$LOCAL" mercado_libre "PRU-ML-2044" 009:3 007:6
movimiento 12 perdida "\"almacenOrigenId\":$LOCAL,\"descripcion\":\"Llegó rota\"" 008:1
venta 9 "$LOCAL" mostrador "" 002:2 005:3 016:5
venta 6 "$CAMIONETA" mostrador "" 014:2 013:1
venta 3 "$LOCAL" mostrador "" 010:40 012:9 003:1
movimiento 2 ajuste "\"almacenOrigenId\":$LOCAL,\"descripcion\":\"Conteo de fin de mes\"" 017:38
venta 1 "$LOCAL" mostrador "" 001:3 007:5 017:6
venta 0 "$LOCAL" mostrador "" 010:25 006:1

echo "Listo: ${#ID[@]} artículos (uno archivado) con sus movimientos. Los códigos empiezan con PRU-."
