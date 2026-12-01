import { useEffect, useState } from "react";
import Modal from "../common/Modal";
import ImagenProducto from "../common/ImagenProducto";
import { PLACEHOLDER_PRENDA } from "../../assets/placeholderPrenda";
import {
  getHistorialPrendasCliente,
  type PrendaHistorialCliente,
} from "../../services/alquiler.service";
import { formatMiles } from "../../utils/formato";

interface Props {
  open: boolean;
  onClose: () => void;
  clienteId: number | string;
  nombreCliente: string;
}

// Acepta "YYYY-MM-DD" o ISO con hora; evita corrimientos de zona horaria
const formatearFecha = (fecha?: string) => {
  if (!fecha) return "";
  const m = String(fecha).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(fecha);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("es-PY");
};

const COLOR_ESTADO: Record<string, string> = {
  Pendiente: "bg-amber-100 text-amber-800",
  Entregado: "bg-blue-100 text-blue-800",
  Devuelto: "bg-green-100 text-green-800",
  Cancelado: "bg-slate-200 text-slate-600 line-through",
};

export default function HistorialPrendasModal({
  open,
  onClose,
  clienteId,
  nombreCliente,
}: Props) {
  const [prendas, setPrendas] = useState<PrendaHistorialCliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelado = false;
    setCargando(true);
    setError(null);
    getHistorialPrendasCliente(clienteId)
      .then((data) => {
        if (!cancelado) setPrendas(data);
      })
      .catch((err: { message?: string }) => {
        if (!cancelado)
          setError(err?.message || "No se pudo cargar el historial");
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [open, clienteId]);

  const cantidadAlquileres = new Set(prendas.map((p) => p.AlquilerId)).size;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Historial de prendas: ${nombreCliente}`}
      maxWidth="max-w-5xl"
    >
      {cargando ? (
        <p className="text-sm text-slate-600">Cargando historial...</p>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : prendas.length === 0 ? (
        <p className="text-sm text-slate-600">
          Este cliente todavía no alquiló prendas.
        </p>
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-600">
            {prendas.length} {prendas.length === 1 ? "prenda" : "prendas"} en{" "}
            {cantidadAlquileres}{" "}
            {cantidadAlquileres === 1 ? "alquiler" : "alquileres"}
          </p>
          <div className="max-h-[60vh] overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm text-slate-700">
              <caption className="sr-only">
                Prendas alquiladas por {nombreCliente}
              </caption>
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th scope="col" className="px-3 py-2">Prenda</th>
                  <th scope="col" className="px-3 py-2">Alquiler</th>
                  <th scope="col" className="px-3 py-2">Fecha alquiler</th>
                  <th scope="col" className="px-3 py-2">Entrega</th>
                  <th scope="col" className="px-3 py-2">Devolución</th>
                  <th scope="col" className="px-3 py-2">Estado</th>
                  <th scope="col" className="px-3 py-2 text-right">Precio</th>
                </tr>
              </thead>
              <tbody>
                {prendas.map((p) => (
                  <tr
                    key={`${p.AlquilerId}-${p.AlquilerPrendasId}`}
                    className="border-t border-slate-100"
                  >
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-3">
                        <ImagenProducto
                          productoId={p.ProductoId}
                          tieneImagen={p.TieneImagen}
                          ancho={80}
                          alt={p.ProductoNombre || "Prenda"}
                          fallback={PLACEHOLDER_PRENDA}
                          className="h-10 w-10 shrink-0 overflow-hidden rounded object-cover"
                        />
                        <div>
                          <div className="font-medium text-slate-900">
                            {p.ProductoNombre || `Producto ${p.ProductoId}`}
                          </div>
                          <div className="text-xs text-slate-500">
                            {[p.ProductoCodigo, p.TipoPrendaNombre]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2">#{p.AlquilerId}</td>
                    <td className="px-3 py-2">
                      {formatearFecha(p.AlquilerFechaAlquiler)}
                    </td>
                    <td className="px-3 py-2">
                      {formatearFecha(p.AlquilerFechaEntrega)}
                    </td>
                    <td className="px-3 py-2">
                      {formatearFecha(p.AlquilerFechaDevolucion)}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          COLOR_ESTADO[p.AlquilerEstado] ||
                          "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {p.AlquilerEstado}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {formatMiles(p.AlquilerPrendasPrecio)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Modal>
  );
}
