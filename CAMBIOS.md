# Cambios aplicados (nuevo PDF cambios_a_realizar.pdf)

## NUEVO) Módulo de RESERVAS (backend)
Se agregó todo el backend para reservar lotes:
- Nueva tabla `reservas` (entity Reserva) con el lote, el cliente, la seña en
  US$, la fecha y el estado (ACTIVA / CANCELADA / CONVERTIDA).
- Nuevo módulo src/modules/reserva/ (controller + service + dto) con endpoints
  para crear, listar, cancelar y borrar reservas.
- Al crear una reserva se valida que el lote esté LIBRE y que la seña no supere
  el precio; el lote pasa a RESERVADO y se guarda el monto de seña en el lote
  (campo nuevo `monto_reserva`).
- El servicio de lotes ahora devuelve `precioVenta` (precio menos la seña) y
  `montoReserva`, para que el front muestre el saldo.
- Al concretar la venta de un lote reservado, la reserva queda CONVERTIDA y el
  lote resetea su monto de seña.
- La tabla y la columna nueva se crean solas al arrancar (synchronize) y también
  quedan en sql/01_schema.sql.

## 7) Permisos de los roles VENTA y COBRANZA (CORREGIDO)
Era el error principal: al entrar con Ventas o Cobranza daba "No tenés permisos".
- RolesGuard ahora normaliza los roles: "VENTA" (como lo guarda la base) y
  "VENTAS" (como estaba escrito en algunos controladores) se tratan como el
  mismo rol. Igual para COBRANZA/COBRANZAS. Así el permiso ya no se rompe por
  singular/plural.
- Se abrió la LECTURA (GET) de /loteos, /manzanas, /lotes, /usuarios y /roles a
  Ventas y Cobranza (antes eran solo de Admin, por eso no cargaba la pantalla).
- Crear/editar/borrar sigue siendo solo de Admin. Ventas además puede crear el
  cliente al registrar una venta.

## Pendiente para la próxima entrega
- Recuperar contraseña + mandar la contraseña por mail al crear un cliente:
  el envío de correo necesita un servidor de mail (SMTP) que este entorno no
  tiene. Se implementará con un aviso claro y datos de configuración.
- Reservas y mostrar siempre el valor en $ tomando el dólar (se continúa).

## Precios en dólares (US$)
Todos los precios y montos del sistema se muestran ahora en dólares, con el
signo "US$" en lugar del signo de pesos (panel, clientes, ficha, ventas,
reportes y cobranzas). La cotización del dólar del encabezado sigue en pesos.
No hay conversión de valores: solo cambió el símbolo y la etiqueta de moneda.

## Recuperar contraseña + contraseña por mail al crear cliente
- Nuevos endpoints: POST /auth/forgot-password (pide enlace de recuperación),
  POST /auth/reset-password (define la clave nueva con el token),
  GET /auth/reset-password/:token (valida el token).
- Al crear un cliente se le genera una contraseña provisoria y se le manda por
  correo con un enlace para que elija la suya. El alta NO se frena si el correo
  falla.
- Para enviar correos hay que completar los datos SMTP en el .env
  (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM) y FRONTEND_URL.
  Hay un ejemplo con Gmail en .env.example. Sin esos datos, la app sigue
  funcionando pero los mails no salen (queda avisado en la consola).
- Se agregó la tabla password_resets (ya incluida en sql/01_schema.sql y se
  crea sola con synchronize).

## Reservas (ya operativas)
Módulo de reservas conectado con ventas: se toma una seña en US$, el lote
pasa a "Reservado" y, al vender, la reserva activa se marca como convertida y
la seña se descuenta del valor del lote.

## Nota sobre estos ajustes (frente conectado con reservas)
El backend YA soportá todo lo pedido, no hizo falta tocar código:
- Al registrar una venta de un lote reservado, el servicio de ventas marca la
  reserva ACTIVA como CONVERTIDA y el lote pasa a VENDIDO (solo bloquea los
  lotes ya VENDIDOS).
- El listado de reservas filtra por cliente cuando el rol es CLIENTE, así
  cada cliente ve solo su reserva.
- El envío de correos (bienvenida y recuperación de clave) ya está incluido;
  solo falta cargar los datos SMTP en el .env para que los mails salgan.
