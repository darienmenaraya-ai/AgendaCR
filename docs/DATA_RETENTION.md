# Conservación de datos de AgendaCR

**Estado:** comportamiento implementado para la demo pública de portafolio

**Actualizado:** 12 de diciembre de 2026

Este documento describe lo que hace el código hoy. No es una política legal ni
define plazos para operar un servicio con clientes reales.

## Decisión para la demo

AgendaCR conserva los registros funcionales y no los elimina por antigüedad.
Esto protege la agenda, el historial de servicios, las reseñas verificadas y los
reportes manuales. La base compartida del portafolio puede reiniciarse o cambiar
durante el desarrollo; no se ofrece como archivo comercial de largo plazo.

No se añade una eliminación automática de citas, pagos o notas: hacerlo por
fecha podría borrar información que el negocio aún necesita. La persona puede
eliminar su cuenta desde el panel tras confirmar su contraseña. La acción revoca
sesiones y credenciales, elimina favoritos, reseñas y notas privadas, cancela
citas futuras propias y, si era propietaria, cierra y oculta sus negocios y
cancela las citas futuras de estos. El historial y los importes necesarios
permanecen enlazados a una cuenta anonimizada; referencias de pago y notas
privadas se eliminan o sustituyen. PostgreSQL bloquea reservas y nuevos negocios
asociados a cuentas eliminadas.

## Datos temporales

| Dato                    | Vigencia funcional              | Limpieza implementada                                                |
| ----------------------- | ------------------------------- | -------------------------------------------------------------------- |
| Sesiones                | Hasta 7 días                    | Se purgan gradualmente después de expirar.                           |
| Verificaciones          | 1 hora para completar el enlace | Se purgan gradualmente al vencer.                                    |
| Límites de solicitudes  | Ventana propia por operación    | Los contadores inactivos por más de 24 horas se purgan gradualmente. |
| Invitaciones del equipo | 7 días para aceptar             | El registro se purga 90 días después de expirar.                     |

La limpieza se intenta durante aproximadamente el 1 % de las comprobaciones de
límite de solicitudes. Cada pasada elimina como máximo 500 filas de cada tabla;
por eso los plazos de purga son aproximados. Un error de limpieza no bloquea la
solicitud del usuario y solo se registra mediante el logger sanitizado.

## Registros operativos

| Categoría                      | Tratamiento actual                                                                                          |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Citas y sus estados            | Sin eliminación automática; permanecen mientras exista el negocio y su historial.                           |
| Notas privadas y notas de cita | Sin plazo automático; deben contener solo información ficticia en la demo.                                  |
| Reseñas                        | Permanecen ligadas a la cita verificada; no tienen purga por antigüedad.                                    |
| Referencias de pago manual     | Se conserva la referencia, monto y estado; no hay procesamiento bancario ni purga automática.               |
| Cuenta                         | Eliminable desde el panel; identidad y credenciales se anonimiza/elimina y se revocan sus sesiones.         |
| Copias de Neon                 | La retención depende de la configuración del proveedor y debe verificarse antes de operar con datos reales. |

## Requisitos antes de aceptar datos reales

1. Definir quién responde por los datos y habilitar un canal privado de
   solicitudes; no usar issues públicos para información personal.
2. Definir qué campos de citas, reseñas y pagos se conservan o anonimizan y por
   cuánto tiempo, con revisión profesional apropiada para el uso previsto.
3. Prueba manual del flujo de eliminación completada en Neon Demo el 12 de
   diciembre de 2026 con una cuenta ficticia. Aún se debe decidir si se ofrece
   exportación de datos antes de cerrar una cuenta.
4. Confirmar la retención de copias de seguridad y de los proveedores activados
   en cada entorno.
