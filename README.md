# Renflex

Web de venta y canje de tecnología, con cotizador de equipos usados y panel de administración. La diseñé y programé para un emprendimiento propio y está en producción.

**[Ver la web funcionando](https://renflex-bo6e.vercel.app)**

> Esta es una copia para portfolio. El repositorio original es privado. Los datos de los tests y el contacto de WhatsApp son ficticios.

## Qué hace

- **Catálogo** de equipos nuevos y usados, administrado desde el panel.
- **Cotizador**: el cliente carga el modelo, la capacidad y el estado de su equipo, y ve al instante un valor estimado.
- **Canje**: calcula la diferencia entre el equipo que entrega y el que se lleva, y arma el mensaje de WhatsApp.
- **Cuentas** de clientes y administradores, con permisos separados.
- **Panel de gestión**: productos, stock por unidad, ventas, cobros en cuotas, compras y deudas con proveedores, gastos, reparto entre socios y estadísticas.

## Stack

| Parte | Tecnologías |
|---|---|
| API | Node, Express 5, Prisma 7, PostgreSQL, Zod, JWT (`jose`) |
| Front | React 19, Vite, React Router, Three.js |
| Deploy | Vercel y Supabase |

## Código para mirar primero

| Tema | Archivo |
|---|---|
| Cotizador: una función pura que usan la API y el front, así los dos calculan igual | [`quoteCalculator.js`](api/src/services/quoteCalculator.js) |
| Cobros, pagos y ganancia en dos monedas | [`settlement.js`](api/src/services/settlement.js) |
| Detección de clientes duplicados, con tolerancia a errores de tipeo | [`customerMatch.js`](api/src/services/customerMatch.js) |
| Contraseñas con scrypt y sesiones firmadas | [`auth.js`](api/src/lib/auth.js) |
| Modelo de datos | [`schema.prisma`](api/prisma/schema.prisma) |
| Escena 3D del inicio | [`HeroScene.jsx`](web/src/components/HeroScene.jsx) |
| Criterios de diseño | [`DESIGN.md`](web/DESIGN.md) |

## Correrlo en local

Necesitás Node 20.19 o superior.

**1. Base de datos.** En una terminal:

```bash
cd api
npm install
cp .env.example .env
npm run db:local
```

Copiá la URL `postgres://…` que aparece en `DATABASE_URL` y `DIRECT_URL` del `.env`. Poné también `DB_POOL_MAX=1` y un `JWT_SECRET` de 32 caracteres o más.

**2. API.** En otra terminal:

```bash
cd api
npm run db:deploy
npm run db:seed
npm run admin:create
npm run dev
```

**3. Front.** En una tercera:

```bash
cd web
npm install
npm run dev
```

Se abre en `http://localhost:5173` y el panel está en `/admin`.

## Tests

```bash
cd api
npm test
```

## Autor

Agustín Renzi · [github.com/AgusRenzi](https://github.com/AgusRenzi)
