# Lista al cierre

**[Probar el ejercicio](https://erickhdez616.github.io/lista-al-cierre/)** · [Taller de 90 minutos](TALLER.md) · [See the exercise in English](https://erickhdez616.github.io/lista-al-cierre/?lang=en)

Una coordinación recibe dos archivos al terminar una sesión. En uno aparecen dos conexiones para el mismo lugar. En el otro falta una calificación. Si la primera dura 45 minutos y la segunda 38, ¿de verdad podemos registrar 83 minutos?

Diseñé un ejercicio con doce lugares ficticios en dos grupos. El lugar A01 empieza en el minuto 0 y sale en el 45. La segunda conexión va del 30 al 68. Al cubrir dos veces el tramo de 30 a 45, la suma añade 15 minutos de más. El mínimo de la práctica es 72. Esa diferencia cambia el siguiente paso.

![Dos barras comparten 15 minutos. La línea de tiempo de A01 marca 68 minutos únicos y el total de dos grupos queda en tres lugares para revisión final.](preview.jpg)

## Tres cortes de la misma sesión

| Minuto desde el inicio | Revisión final | Seguimiento | Falta un dato | En conflicto |
| ---: | ---: | ---: | ---: | ---: |
| [95](https://erickhdez616.github.io/lista-al-cierre/?cut=95) | 3 | 5 | 3 | 1 |
| [120](https://erickhdez616.github.io/lista-al-cierre/?cut=120) | 5 | 4 | 1 | 2 |
| [180](https://erickhdez616.github.io/lista-al-cierre/?cut=180) | 6 | 4 | 0 | 2 |

Al minuto 95, contar la duración de cada conexión por separado enviaría cinco lugares a revisión final. Al contar minutos únicos pasan tres. Los dos cálculos quitan las mismas copias exactas, usan los mismos límites de sesión y consultan los mismos resultados. Solo cambia el tratamiento del tiempo común.

En el corte 120, la cifra de revisión final sube en dos. **Cambian cuatro lugares.** Aparecen datos nuevos para A01, A05 y B05. En [B06](https://erickhdez616.github.io/lista-al-cierre/?cut=120&seat=B06), V17 tiene dos versiones distintas. Dejo el tiempo indeterminado y pido la fuente. El corte anterior sigue siendo reproducible.

## [Diez sesiones y una sustitución](https://erickhdez616.github.io/lista-al-cierre/modulo/)

En una segunda práctica, dos folios tienen siete asistencias en un módulo de diez sesiones. Una actividad de sustitución cambia el resultado de uno de ellos. Al día 12, sumar todas las marcas positivas enviaría a seis de ocho folios a revisión final. Al separar actividades, versiones y ausencias, solo pasan cuatro. En el [recorrido de tres minutos](MODULO.md) explico qué cambia al día 14 y cómo comprobar 300 configuraciones mediante una consulta SQL independiente.

## Repetir el cálculo

Se necesitan Node.js 22 o posterior y Python 3.10 o posterior con sus bibliotecas estándar. No uso paquetes externos ni servicios de pago.

```sh
node --test
node report.js 95 72 80
node report.js 120 72 80
python verify.py
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Abre http://127.0.0.1:8080/. El comando de reporte admite tres enteros en orden, minuto de corte, minutos mínimos y puntos mínimos. La salida estándar es el CSV de revisión. El resumen de control, las filas ajenas a los grupos y los cambios del método de suma van a la salida de diagnóstico.

Comprobé las tres exportaciones de la página con el resultado del programa de consola. Coincidieron los bytes de cada archivo, con doce renglones de datos por corte. Para comprobar el tiempo sin reutilizar el algoritmo de la interfaz, en [SQL](minutes.sql) generé los 90 minutos posibles y conté los que aparecían al menos una vez. El [segundo cálculo](verify.py) en Python coteja seis campos de cada registro, incluida su clave.

- 20 pruebas automatizadas. Una compara 3,025 pares de intervalos contra un conjunto de minutos.
- 91 cortes, cinco reglas de tiempo y seis reglas de puntaje producen 2,730 configuraciones. Cada una incluye doce lugares. Los dos cálculos coincidieron en los 32,760 registros.
- La suma simple cambiaría la decisión en 1,830 de esas filas. Son variaciones del mismo material. Esta cifra no estima errores en otros cursos.

## Datos y reglas

- [Grupos](docs/roster.csv) usa `group` y `seat` como clave conjunta. Importa el número como texto para conservar el cero inicial.
- [Conexiones](docs/visits.csv) contiene 20 renglones. El inicio se incluye y el final se excluye. Cuento solo el tiempo de la sesión de 0 a 90 minutos. [Resultados](docs/scores.csv) contiene 15 renglones, cada puntaje entre 0 y 100.
- `loaded` mide los minutos entre el inicio del grupo y la carga. No es la hora en la que sucedió la actividad. Solo uso cargas visibles al momento del corte.
- Cada evento se identifica dentro de su archivo, grupo y lugar. Una copia del mismo dato se omite. Si cambia su contenido, o hay dos puntajes distintos para un lugar, mantengo el conflicto hasta revisión. No hay reintentos de examen autorizados en esta práctica.
- Tienen prioridad los conflictos, después los datos faltantes y por último las reglas de seguimiento. Los mínimos son inclusivos. Los dos eventos sin inscripción, V18 y G14, aparecen fuera de la tabla. Las etiquetas de salida son `ready`, `follow`, `wait` y `conflict`.
- La interfaz lee únicamente los tres archivos propios. Su lector admite un esquema restringido de códigos y enteros. Un registro agregado que ya eliminó las entradas y salidas no permite reconstruir los intervalos.

## Alcance

Creé este caso de portafolio con apoyo de IA y datos inventados. El taller es para practicar el control de archivos. Una conexión abierta no demuestra participación. Las reglas son un ejemplo. No se captura información de personas, no se calcula una nota nueva y no se emiten constancias.

## English overview

I built a [bilingual workshop](https://erickhdez616.github.io/lista-al-cierre/?lang=en#workshop) about checking records before a human review. Two groups reuse seat numbers. At minute 95, one seat has 83 minutes of logged calls but only 68 distinct minutes. Switch to minute 120 to see a late report and a conflicting revision. Download both queues and identify three seats entering final review and one leaving it. All files are fictional. The examples show how to ask for evidence while leaving unresolved values blank.
