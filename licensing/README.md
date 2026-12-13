# Licensing · Asignación comercial de POS v1

Licensing es dueño de `quota.active_pos`, las concesiones y el vínculo exclusivo. [Solicitud](commands/v1/licensing.pos-assignment.v1.schema.json), [resultado](commands/v1/licensing.pos-assignment.result.v1.schema.json), [vectores](fixtures/pos-assignment/v1/cases.json) e [índice](index.json). El registro indica el estado de admisión. Solo son cargas privadas versionadas. Su admisión no crea rutas públicas, permisos, credenciales ni activaciones. No exponer las cargas al navegador. Un adaptador requiere su propio contrato de transporte autenticado antes del consumo.

## Autoridad antes de operar

Verificar la identidad técnica vigente del emisor, audiencia de Licensing, propósito y operación exactos. Identity conserva la identidad de cuenta, sesión, dispositivo probado y aprobado, pertenencia, sucursal, POS lógico activo, alcance, permiso y elevación que corresponda. Reconstruir organización y actor desde la decisión vigente ligada al intento y contenido. Contrastar todos los identificadores antes de leer, revelar conflictos, reproducir un resultado o escribir. Un comando, un rol local, la aprobación del navegador o un resultado anterior jamás acreditan autoridad. Sin evidencia válida denegar. Mantener la auditoría sin credenciales ni PII en telemetría.

Una organización tiene un cupo base sin vencimiento, incluso sin suscripción. Free y Pro suman por igual un cupo por concesión adicional distinta y vigente. Solo la administración interna de Licensing con autorización específica y origen auditable puede emitir o retirar concesiones. El usuario del comercio nunca concede cupos. Una baja de Pro no cancela adicionales independientes. No reactivar una concesión retirada ni reutilizar su identificador.

## Operaciones

| Acción | Precondición y efecto local | Resultado |
| --- | --- | --- |
| grant_extra | Una concesión por organización e ID nuevo. Intervalo UTC de inicio incluido y fin excluido, con inicio anterior al fin. | granted |
| revoke_extra | Retirar la concesión exacta. Al reducir capacidad conservar el POS base elegido o el predeterminado visible. Impedir uso de excedentes en la misma transacción, sin borrar turnos ni historia. | withdrawn |
| reserve | Verificar derecho disponible y alcance. Reservar un cupo, POS y dispositivo libres, sin habilitar uso. Incluir reservas en el consumo de cupo. | reserved |
| activate | Solo la reserva vigente y exacta, con prueba del dispositivo destino y cupo aún vigente. | active |
| release | Cancelar una reserva exacta sin activar el POS. | released |
| revoke | Retirar la asignación activa exacta e invalidar su uso online. No impedir cierre seguro ni recepción autorizada de hechos anteriores. | revoked |
| transfer | Exigir asignación activa, destino distinto y libre y entrega verificada con sus dueños, sincronización y cierre de turno confirmados. Retirar el vínculo anterior y reservar el mismo cupo para el nuevo dispositivo atómicamente. | reserved |
| check | Solo para la operación protegida actual. Verificar asignación activa, generación, finalidad, autorización y cupo vigentes. Vincular la acción y la huella de la petición original a su versión canónica financiera o de venta. No reutilizar ni persistir una respuesta como permiso. | eligible |

La asignación pertenece a una sola organización, sucursal, POS y dispositivo. Un POS y un dispositivo solo pueden tener un vínculo reservado o activo cada uno, incluso entre organizaciones. Serializar también la disputa por el último cupo. La generación crece por POS al emitir una nueva asignación y jamás vuelve a cero. Una transferencia devuelve ID nuevo, generación mayor y el dispositivo destino. La referencia de entrega se valida contra el origen y destino exactos y se consume una sola vez. La activación posterior es explícita. No hay emergencia offline ni reemplazo excepcional en esta versión.

## Reducción de cupo

Tanto una revocación como el vencimiento natural reducen el cupo efectivo desde el instante del corte. En cada decisión de uso o cambio reconciliar en orden los cortes pendientes de la organización bajo exclusión local, incluso si llegaron nuevas altas entre dos lecturas. Usar la hora del dueño después de las esperas. En el instante valid_until ya no hay derecho. No depender de un proceso periódico, un comando posterior de baja ni una consulta del navegador para invalidar excedentes.

Conservar primero el POS base elegido explícitamente si sigue asignado. Si falta, mostrar como predeterminado el primer vínculo según el orden estable de activos antes que reservas y, dentro de cada grupo, assignment_id ascendente. Completar los cupos vigentes con ese mismo orden. Retirar y auditar en la transacción las demás asignaciones y reservas, con efecto desde el corte. No reactivar las retiradas si después aumenta la capacidad. Preservar turnos, hechos anteriores, cierre y sincronización autorizada.

## Recuperación y límites

Cada mutación y su auditoría, huella y desenlace son una transacción local. Sin consultas entre bases. La clave durable es organización y command_id, con actor, acción y contenido inmutables. SHA-256 hexadecimal minúsculo sobre UTF-8 JCS del comando completo, sin claves duplicadas. Verificar procedencia, correlación, huella y correspondencia completa de alcance, generación, resultado y recurso antes de incorporar. Ningún ID de entrega, de concesión o de actor sustituye la prueba del dueño. Evitar revelar datos de otra organización en los rechazos.

Ante respuesta perdida, consultar el desenlace con la misma intención y autoridad actual antes de reintentar un efecto. El mismo comando de mutación autenticado reproduce el recibo original, incluso tras un retiro, sin reactivar nada. Una clave distinta no duplica una concesión o asignación. Misma clave con otro contenido produce idempotency_conflict. Cada check necesita una decisión nueva, aun para la misma asignación. Un rechazo no contiene datos de asignación. Una caída se expresa como unknown con razón unavailable o ausencia de respuesta. No confirma ni rechaza el efecto y jamás concede acceso. No guardar unknown como recibo terminal ni sobrescribir un recibo existente. Conservar la intención y su clave. Al recuperar, reautorizar y consultar el mismo comando bajo exclusión. Si hay recibo terminal devolverlo. Si sigue en curso mantener la incertidumbre. Solo ante ausencia comprobada de efecto y de trabajo en curso se permite procesar la misma mutación con su clave original y sus precondiciones vigentes. Un denied es un rechazo de la petición, sin convertir fallos de autenticación o conflictos de clave en un reemplazo del recibo original. Nunca interpretar un recibo como vigencia actual. Conservar los hechos aceptados y su conciliación, incluso ante baja o caída. Sin cambios en bootstrap, suscripciones, identidad fiscal o ventas offline.

## Validación

Ejecutar `node --test test/licensing/*.test.mjs` y `node scripts/licensing/prepare-pos-assignment-v1.mjs .ci-artifacts/pos-assignment-local` en un destino nuevo. Ejecutar `sh scripts/licensing/validate-pos-assignment-v1.sh .ci-artifacts/pos-assignment-local` con Sourcemeta 16.10.0. Los vectores validan el transporte. El aislamiento SQL, el retiro concurrente, la identidad operativa y la entrega efectiva requieren pruebas de integración del propietario.
