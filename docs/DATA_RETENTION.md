# Conservación de datos de AgendaCR

**Estado:** decisión de alcance para la demo de portafolio  
**Actualizado:** 4 de diciembre de 2026

Este documento describe lo que hace el código hoy. No es una política legal ni
define plazos para operar un servicio con clientes reales.

## Decisión para la demo

AgendaCR conserva los registros funcionales y no los elimina por antigüedad.
Esto protege la agenda, el historial de servicios, las reseñas verificadas y los
reportes manuales. En esta etapa solo deben utilizarse negocios, cuentas y
reservas ficticios; no deben ingresarse referencias reales de SINPE ni datos
personales de clientes.

No se añade una eliminación automática de citas, pagos o notas: hacerlo por
fecha podría borrar información que el negocio aún necesita. Tampoco se añade
una acción de eliminación integral de cuenta mientras no exista un flujo para
transferir o cerrar negocios y decidir qué hacer con sus historiales. Las
relaciones de PostgreSQL restringen la eliminación de usuarios vinculados a
negocios, profesionales, citas e informes de pago para evitar una cascada que
rompa esos registros.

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
| Cuenta                         | No hay eliminación integral ni canal dedicado de solicitudes en esta versión.                               |
| Copias de Neon                 | La retención depende de la configuración del proveedor y debe verificarse antes de operar con datos reales. |

## Requisitos antes de aceptar datos reales

1. Definir quién responde por los datos y habilitar un canal privado de
   solicitudes; no usar issues públicos para información personal.
2. Diseñar un flujo de cierre o transferencia de negocio antes de permitir que
   un propietario elimine su cuenta.
3. Definir qué campos de citas, reseñas y pagos se conservan o anonimizan y por
   cuánto tiempo, con revisión profesional apropiada para el uso previsto.
4. Implementar y probar exportación, eliminación o anonimización, revocación de
   sesiones y verificación de identidad antes de ejecutar cambios irreversibles.
5. Confirmar la retención de copias de seguridad y de los proveedores activados
   en cada entorno.
