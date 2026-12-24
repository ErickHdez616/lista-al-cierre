# ¿Bastan siete asistencias?

[Practicar en español](https://erickhdez616.github.io/lista-al-cierre/modulo/) · [Practice in English](https://erickhdez616.github.io/lista-al-cierre/modulo/?lang=en) · [Datos ficticios](docs/modulo/events.csv)

Construí este ejercicio para practicar cómo explicarle una lista de cierre a otra persona. Se trabajan ocho folios y diez sesiones imaginarias. El mínimo inicial es 80 %, es decir, ocho sesiones documentadas por folio. El ejercicio no acredita personas ni impone condiciones a ningún curso. Preparé el material con asistencia de IA. Las decisiones del programa son reglas escritas que se pueden probar sin conexión a un modelo.

## Prueba de tres minutos

1. Empieza en el día 12. R01 y R02 tienen siete asistencias. Pregunta a quien revisa si debe hacer lo mismo en ambos casos. En la sesión 8, la actividad de R01 está validada y la de R02 sigue pendiente. Solo el primer folio reúne ocho sesiones documentadas en ese momento.
2. Elige R03. La actividad coincide con una presencia en la sesión 4. ¿Qué añadiría una suma directa? Revisa R05 en la misma sesión. Hay dos valores distintos con la misma versión y todavía falta una aclaración.
3. Conserva los dos CSV de los días 12 y 14. ¿Por qué el conteo sube en uno si tres folios cambian de categoría entre los que pasan a revisión final? Entran R02 y R05. Sale R04 por la anulación de su actividad. Antes de concluir, identifica el cambio de R06 entre las demás categorías.

## Resultados al 80 %

| Día de corte | Suma simple | Para revisión final | Pedir evidencia | Faltan sesiones | Resolver conflicto |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 3 | 2 | 3 | 3 | 0 |
| 12 | 6 | 4 | 2 | 1 | 1 |
| 14 | 7 | 5 | 0 | 3 | 0 |

La comparación simple da una unidad por cada asistencia registrada y otra por cada actividad que haya constado como válida para esa sesión hasta la fecha de corte. Descuenta copias exactas. Cuenta de más si una actividad coincide con una presencia, se anula o queda en disputa. La diferencia es propia de este archivo y de las reglas del ejemplo. En un curso real habría que confirmar qué se puede sustituir, por cuánto, desde cuándo y con la autorización de quién.

## Qué determina cada sesión

La clave combina folio, sesión y fuente. La versión `rev` pertenece a esa clave. `seen` indica el día en que se conoció el registro. Se conservan las versiones anteriores para explicar el resultado. Se toma únicamente la versión más alta conocida al corte por cada fuente. En R08 una versión antigua llega tarde y no cancela la que ya se recibió.

- Si dos valores de la revisión vigente se contradicen, se detiene el folio. Una revisión posterior sin conflicto permite volver a evaluarlo.
- Una asistencia registrada cuenta una vez. Solo una ausencia expresa admite sustitución. Con una lista faltante se pide primero la fuente. La ausencia y el dato desconocido se mantienen separados.
- Una actividad validada cubre una sola ausencia de esa misma sesión. Una pendiente o una anulada todavía no la cubre. No se transfiere crédito a otra sesión.
- El mínimo de sesiones es el primer entero que alcanza el porcentaje. Al 81 % hacen falta nueve. Si ya se alcanza el mínimo y no hay conflicto, el folio pasa a revisión humana aunque queden pendientes que no alteren el mínimo.
- Si la evidencia abierta puede cambiar el resultado se solicita. En otro caso se indican sesiones faltantes. Ninguna categoría produce una calificación.

La tabla usa 95 registros inventados y un esquema restringido. Cada fila conserva un código, una sesión, una fuente, una revisión, un día de carga y un valor. Los archivos del ejercicio de una sesión se procesan por separado. No se aceptan archivos subidos por visitantes ni datos de contacto.

## Repetir el cálculo

```sh
node --test test/module.test.js
node module.js 12 80
node module.js 14 80
python module_check.py
```

Con la consola y el navegador comprobé que los tres cortes exportados al 80 % coincidieran byte por byte. Además evalué los tres días con cada porcentaje entero del 1 al 100. El control en Python y SQL reconstruyó por separado los 2,400 renglones de ocho folios en 300 configuraciones. Coincidieron los 31,200 campos de salida. Es una comprobación interna de consistencia. La regla del curso todavía necesitaría validación independiente.

## English walkthrough

At the day 12 cutoff, R01 and R02 have both attended seven sessions. Only R01 has a verified makeup for session 8. Switch to R03 to find a task that would duplicate attendance. R05 needs a corrected revision. On day 14 two records join the review queue while a third leaves it. Compare the two exports by record ID. A human reviewer still owns the decision. All records are fictional.
