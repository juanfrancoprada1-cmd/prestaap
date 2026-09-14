# Rediseño general de PrestApp

## Objetivo
Mantener intactas las funciones actuales y reorganizar PrestApp en tres experiencias claras: calculadora pública en `/`, grupos en `/grupos` y panel financiero en `/panel`, conservando `/admin` para compatibilidad y ajustes avanzados.

## 1. Inicio público con la calculadora actual
- Renderizar la calculadora existente directamente en `/`, sin exigir sesión y sin sustituir su diseño verde/cyan.
- Mantener Limpiar, Copiar, Exportar, Importar, Personalizar y Salir.
- Hacer que Salir abra `/auth` cuando no exista sesión y cierre sesión cuando sí exista.
- Añadir al final de la calculadora los accesos destacados “Mis Grupos” y “Panel de préstamos”. Si falta sesión, guardar el destino y abrir el login; al entrar, continuar automáticamente.
- Conservar `/prestapp.html` como compatibilidad, pero usar `/` como entrada oficial.

## 2. Navegación principal y compatibilidad
- Crear una navegación autenticada adaptable: barra inferior fija en móvil y navegación compacta en escritorio con Inicio, Panel, Grupos y Mi cuenta.
- Crear rutas protegidas `/panel`, `/panel/clientes`, `/panel/prestamos` y `/cuenta`.
- Mover cuentas y ajustes técnicos a “Mi cuenta → Configuración avanzada”, visibles solo para quien tenga permisos administrativos.
- Mantener las rutas `/admin/*`; las vistas operativas antiguas redirigirán a sus equivalentes nuevas, mientras cuentas y configuración seguirán disponibles para compatibilidad.

## 3. Grupos fuera del panel admin
- Crear `/grupos` con regreso a la calculadora, estados de carga/vacío y selector cuando haya varios grupos.
- Reutilizar la lógica real existente para crear, unirse, copiar/regenerar código, listar miembros, cambiar roles, expulsar y abandonar.
- Incorporar creación con nombre, descripción e imagen circular con vista previa.
- Incorporar edición de datos e imagen, permisos por rol y eliminación con escritura de `ELIMINAR` dentro de la experiencia de Grupos.
- Mostrar roles con badges dorado, azul y gris; conservar el código `PREST-XXXX` generado por la base de datos.
- Redirigir `/admin/groups` y `/admin/groups/settings` a las nuevas pantallas.

## 4. Panel financiero estilo Nequi
- Rediseñar `/panel` con una tarjeta principal de cartera activa, cobros del mes y cartera consolidada del grupo.
- Añadir tarjetas de clientes activos, mora, prestado este mes y cobrado este mes.
- Añadir alertas rojas y amarillas según mora y vencimientos inmediatos.
- Mostrar los próximos cinco cobros con iniciales, cliente, valor, fecha, estado por color y acceso al detalle.
- Añadir “Solo mis datos / Todo el grupo” en panel, clientes y préstamos, respetando RLS y los permisos de grupo.
- Mostrar saldo personal y consolidado sin exponer datos ajenos fuera de un grupo autorizado.

## 5. Pagos con comprobante
- Crear un registro compatible de préstamos para asociar cada préstamo JSON existente a un UUID sin eliminar ni transformar los datos actuales.
- Crear `payments` con préstamo, cuota, monto, método, comprobante, notas, fecha y usuario registrador.
- Crear el bucket privado `payment-receipts`, con límite de imagen y políticas para que solo integrantes autorizados del préstamo puedan subir y leer comprobantes.
- Al marcar una cuota como pagada, abrir un modal con monto editable, método, foto, notas y confirmación; cancelar dejará la cuota sin cambios.
- Guardar el pago y sincronizar el estado de la cuota existente. Al desmarcarla, pedir confirmación y retirar su pago asociado.
- Mostrar método y clip en el historial; abrir el comprobante mediante URL firmada y vista a pantalla completa.

## 6. Interés y mora
- Mantener la fórmula de interés por tipo de préstamo y conectar el slider de días a una mora configurable.
- Guardar `mora_diaria_porcentaje` en los ajustes del usuario, con valor inicial de 1% diario sobre el monto original.
- Mostrar en cada cuota el valor base, mora, días vencidos y total actualizado.
- Aplicar el cálculo en tiempo real en la calculadora y en los detalles, sin modificar cuotas ya pagadas.

## 7. Ingresos por canal
- Consultar pagos del mes con TanStack Query.
- Mostrar barras horizontales de Efectivo, Nequi, Bancolombia, Daviplata y Otro, con monto y porcentaje.
- Ocultar completamente la sección cuando no haya pagos registrados.

## 8. Seguridad y validación
- Aplicar migraciones con GRANT explícitos, RLS y políticas basadas en propietario, acceso compartido y membresía de grupo.
- No usar roles del navegador para autorizar operaciones; mantener la validación de roles en la base de datos.
- Usar TanStack Query para todas las lecturas y mutaciones nuevas, invalidando panel, pagos y préstamos después de cambios.
- Añadir metadatos propios a cada ruta nueva y conservar el tema personalizado actual.
- Verificar compilación, consola, navegación, vista móvil y escritorio, flujo sin sesión, grupos, panel y registro de pago.

## Nota técnica
La app actual guarda cada préstamo dentro del JSON del cliente y no existe una tabla `loans`. Para cumplir la relación `payments.loan_id` sin romper datos existentes, se añadirá una tabla de referencia `loans` que enlaza el cliente y conserva una copia sincronizada del préstamo actual. El JSON seguirá funcionando como hasta ahora durante esta mejora.
