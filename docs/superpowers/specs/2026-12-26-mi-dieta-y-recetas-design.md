# Mi dieta y recetas

Aprobado por el usuario el 2026-12-26 ("sí, armalo").

## Para qué

La dieta que arma la IA hoy se ve una sola vez: no se guarda. La persona quiere cargarla en cualquier día con un toque y,
si no quiere comer eso tal cual, pedir una receta.

## Qué se ve

- La última dieta generada queda guardada como "Mi dieta" y se vuelve a ver en la pantalla de planificar.
- En Nutrición, cada día tiene **Copiar mi dieta** (sólo si hay una dieta guardada y queda alguna comida vacía). Carga las
  comidas de la dieta en las comidas vacías de ese día; las que ya tienen algo no se tocan.
- Cada comida con alimentos tiene **Receta**:
  - **Con estos alimentos**: pasos para cocinar eso mismo.
  - **Quiero otra cosa**: la persona escribe un pedido ("sin pollo", "algo dulce") y recibe otro plato con calorías y
    macros parecidos. **Usar este** reemplaza lo anotado en esa comida de ese día.
- En los seis idiomas, en la web y en la app.

## Reglas (decisiones de quien lo arma)

- Copiar la dieta pide un plan que incluya dietas (la misma regla que hoy tiene "Agregar al día"). Si no lo incluye, el
  botón lleva a los planes.
- Copiar anda sin señal en la app; la receta necesita internet.
- Cada receta gasta una lectura del cupo diario de IA (el de las fotos de comida), no la dieta del mes.
- El plato nuevo respeta alimentos excluidos y alergias, y queda dentro de ±10 % de las calorías de la comida original.
- La receta es por comida, no una para todo el día.

## Formas que se consideraron

- **Dónde guardar la dieta.** En la cuenta (tabla nueva, una fila por persona) o sólo en el aparato. Se elige la cuenta:
  sirve en la web y en el iPhone y no se pierde al reinstalar. Cuesta una migración de la base.
- **Qué hace "copiar".** Anotar las comidas como comidas normales del día (elegido: se editan y borran como cualquiera) o
  mostrar la dieta aparte sin contarla.

## Fuera de alcance

Varias dietas guardadas, dieta distinta por día de la semana, guardar recetas, receta del día entero.

## Condiciones

- Las apps ya instaladas (hasta 2.6) siguen funcionando igual; en ellas la dieta nueva también queda guardada.
- La base de producción se cambia sola al publicar (`vercel-build` corre `prisma migrate deploy`): sólo cambios aditivos.
- Publicar (web) y mandar la 2.7 a Apple se piden por separado.
