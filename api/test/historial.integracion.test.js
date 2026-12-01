// Historial de prendas alquiladas por cliente: todas las prendas de todos sus
// alquileres (sin rango de fechas), las más recientes primero, incluidos los
// cancelados para que se vea el estado.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const { pool, llamar, crearEntorno } = require("./entorno");
const C = require("../controllers/alquiler.controller");

const saltear = process.env.SKIP_DB_TESTS === "1";

describe("historial de prendas por cliente (integración)", { skip: saltear }, () => {
  let e;
  let viejo;
  let nuevo;
  const historial = (clienteId) =>
    llamar(C.getHistorialPrendasPorCliente, { params: { clienteId } });

  before(async () => {
    e = await crearEntorno({ stock: 5 });
    let r = await llamar(C.createAlquiler, {
      body: e.alquiler({
        AlquilerFechaAlquiler: "2039-03-01",
        AlquilerFechaEntrega: "2039-03-05",
        AlquilerFechaDevolucion: "2039-03-08",
        prendas: [{ ProductoId: e.productoId, AlquilerPrendasPrecio: 80000 }],
        AlquilerTotal: 80000,
        CajaId: e.cajaId,
        UsuarioId: e.usuarioId,
      }),
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    viejo = r.body.data.AlquilerId;
    r = await llamar(C.createAlquiler, {
      body: e.alquiler({ CajaId: e.cajaId, UsuarioId: e.usuarioId }),
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    nuevo = r.body.data.AlquilerId;
    r = await llamar(C.updateEstadoAlquiler, {
      params: { id: String(viejo) },
      body: { AlquilerEstado: "Cancelado" },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
  });
  after(async () => {
    await e?.limpiar();
    await pool.end();
  });

  test("devuelve todas las prendas del cliente, las más recientes primero", async () => {
    const r = await historial(String(e.clienteId));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.success, true);
    assert.deepEqual(
      r.body.data.map((p) => p.AlquilerId),
      [nuevo, viejo]
    );
    const [ultima, primera] = r.body.data;
    assert.equal(ultima.ProductoId, e.productoId);
    assert.match(ultima.ProductoNombre, /^TEST /);
    assert.equal(ultima.AlquilerPrendasPrecio, 100000);
    assert.equal(primera.AlquilerPrendasPrecio, 80000);
    assert.equal(primera.AlquilerEstado, "Cancelado");
    assert.ok(ultima.AlquilerFechaEntrega, "trae la fecha de entrega");
    assert.ok(ultima.AlquilerFechaDevolucion, "trae la fecha de devolución");
  });

  test("cliente sin alquileres devuelve lista vacía", async () => {
    const r = await historial("999999999");
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.data, []);
  });

  test("el reporte por cliente trae las prendas de cada alquiler", async () => {
    const r = await llamar(C.getReporteAlquileresPorCliente, {
      query: {
        clienteId: String(e.clienteId),
        fechaDesde: "2039-01-01",
        fechaHasta: "2040-12-31",
      },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const porId = new Map(r.body.data.alquileres.map((a) => [a.AlquilerId, a]));
    const prendaNueva = porId.get(nuevo).Prendas;
    assert.equal(prendaNueva.length, 1);
    assert.equal(prendaNueva[0].ProductoId, e.productoId);
    assert.match(prendaNueva[0].ProductoNombre, /^TEST /);
    assert.equal(prendaNueva[0].AlquilerPrendasPrecio, 100000);
    assert.equal(porId.get(viejo).Prendas[0].AlquilerPrendasPrecio, 80000);
    // Lo que ya traía el reporte sigue igual
    assert.ok(Array.isArray(porId.get(nuevo).Pagos));
    assert.equal(porId.get(nuevo).AlquilerTotal, 100000);
  });

  test("el reporte de todos los clientes también trae las prendas", async () => {
    const r = await llamar(C.getReporteAlquileresPorCliente, {
      query: { clienteId: "todos", fechaDesde: "2040-01-01", fechaHasta: "2040-01-01" },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.data.cliente, null);
    const propio = r.body.data.alquileres.find((a) => a.AlquilerId === nuevo);
    assert.ok(propio, "el alquiler del entorno aparece");
    assert.equal(propio.Prendas.length, 1);
    assert.equal(propio.Prendas[0].ProductoId, e.productoId);
    assert.ok(Array.isArray(propio.Pagos));
  });

  test("id de cliente inválido devuelve 400", async () => {
    const r = await historial("abc");
    assert.equal(r.status, 400);
    assert.equal(r.body.success, false);
    assert.equal(r.body.message, "El ID del cliente debe ser un número");
  });
});
