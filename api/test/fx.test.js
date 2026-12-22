import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInfodolar } from '../src/services/fxService.js';

// Recorte de la portada de infodolar.com (fila del blue)
const html = `<tr><td class="colNombre"><span class="nombre"><a href="/cotizacion-dolar-blue.aspx">Dólar Blue</a></span></td>
<td class="colCompraVenta" data-order="1545.00">$ 1.545,00</td>
<td class="colCompraVenta" data-order="1565.00">$ 1.565,00</td>
<td class="colFecha"><abbr datetime="2026-10-30T16:50:00-03:00">hoy</abbr></td></tr>
<tr><td class="colNombre"><span class="nombre"><a href="/cotizacion-dolar-mep.aspx">Dólar MEP</a></span></td>
<td class="colCompraVenta" data-order="1568.58">x</td><td class="colCompraVenta" data-order="1570.23">x</td></tr>`;

test('lee el blue de venta de infodolar (no el MEP)', () => {
  assert.deepEqual(parseInfodolar(html), { buy: 1545, sell: 1565, updatedAt: '2026-10-30T16:50:00-03:00' });
});

test('si cambia la página, avisa en vez de inventar', () => {
  assert.throws(() => parseInfodolar('<html></html>'));
});
