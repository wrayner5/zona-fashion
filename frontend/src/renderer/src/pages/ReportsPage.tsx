import { useCallback, useEffect, useState, type JSX } from 'react'
import axios from 'axios'
import { FileBarChart, Download, RefreshCw, TrendingUp } from 'lucide-react'

import { getReportSummary } from '../features/reports/reports.service'
import type { ReportSummary } from '../features/reports/reports.types'
import '../features/business-modules.css'

const money=(value:string|number):string=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(Number(value)||0)
const today=():string=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
const firstOfMonth=():string=>`${today().slice(0,7)}-01`
function errorText(error:unknown):string { if(axios.isAxiosError(error)){const detail:unknown=error.response?.data?.detail;if(typeof detail==='string')return detail;if(Array.isArray(detail))return detail.map((item:{msg?:string})=>item.msg??'').filter(Boolean).join(' ');if(!error.response)return 'No se pudo conectar con FastAPI.';return `La API respondió con el código ${error.response.status}.`}return error instanceof Error?error.message:'Ocurrió un error inesperado.' }

export function ReportsPage():JSX.Element {
  const [dateFrom,setDateFrom]=useState(firstOfMonth())
  const [dateTo,setDateTo]=useState(today())
  const [data,setData]=useState<ReportSummary|null>(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')
  const load=useCallback(async():Promise<void>=>{setLoading(true);setError('');try{setData(await getReportSummary(dateFrom,dateTo))}catch(e:unknown){setError(errorText(e))}finally{setLoading(false)}},[dateFrom,dateTo])
  useEffect(()=>{void load()},[load])

  function exportCsv():void {
    if(!data)return
    const rows=[['Indicador','Valor'],['Desde',data.date_from],['Hasta',data.date_to],['Ventas',String(data.sales_total)],['Devoluciones',String(data.returns_total)],['Ingresos netos',String(data.net_revenue)],['Costo de mercancía',String(data.cost_of_goods_sold)],['Utilidad bruta',String(data.gross_profit)],['Compras confirmadas',String(data.purchases_total)],['Abonos a proveedores',String(data.supplier_payments_total)],['Gastos',String(data.expenses_total)],['Utilidad neta',String(data.net_profit)],['Cuentas por pagar',String(data.outstanding_payables)],['Unidades en inventario',String(data.inventory_units)],['Valor inventario a costo',String(data.inventory_cost_value)],[],['Ventas por día','Total'],...data.daily_sales.map(item=>[item.date,String(item.total)]),[],['Producto','Unidades','Total vendido'],...data.top_products.map(item=>[item.product_name,String(item.quantity),String(item.total)])]
    const csv=rows.map(row=>row.map(cell=>`"${String(cell??'').replace(/"/g,'""')}"`).join(';')).join('\r\n')
    const blob=new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8;'})
    const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`zona-fashion-reporte-${dateFrom}-${dateTo}.csv`;link.click();URL.revokeObjectURL(url)
  }

  const kpis=data?[
    ['Ventas',money(data.sales_total)],['Devoluciones',money(data.returns_total)],['Ingresos netos',money(data.net_revenue)],['Costo de mercancía',money(data.cost_of_goods_sold)],['Utilidad bruta',money(data.gross_profit)],['Gastos operativos',money(data.expenses_total)],['Utilidad neta',money(data.net_profit)],['Cuentas por pagar',money(data.outstanding_payables)]
  ]:[]
  const maxDaily=Math.max(1,...(data?.daily_sales.map(item=>Number(item.total))??[]))
  return <main className="ops-page">
    <header className="ops-heading"><div><span className="ops-eyebrow">ANÁLISIS COMERCIAL Y DESEMPEÑO</span><h1>Reportes</h1><p>Consulta indicadores de ventas, devoluciones, compras, utilidad e inventario y exporta los resultados a CSV.</p></div><button type="button" className="ops-button ops-button-primary" onClick={exportCsv} disabled={!data||loading}><Download size={15}/>Exportar CSV</button></header>
    {error&&<div className="ops-alert ops-alert-error" role="alert">{error}</div>}
    <section className="ops-panel"><div className="ops-toolbar"><label className="ops-field">Desde<input type="date" value={dateFrom} max={dateTo} onChange={(event)=>setDateFrom(event.target.value)}/></label><label className="ops-field">Hasta<input type="date" value={dateTo} min={dateFrom} onChange={(event)=>setDateTo(event.target.value)}/></label><button type="button" className="ops-button" onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/>Actualizar reporte</button></div>
      {loading?<div className="ops-empty">Generando reporte...</div>:data?<div className="ops-grid">{kpis.map(([label,value])=><article className="ops-metric" key={label}><span>{label}</span><strong>{value}</strong><small>{dateFrom} → {dateTo}</small></article>)}</div>:<div className="ops-empty">No hay información disponible para el periodo.</div>}
    </section>
    {data&&<div className="ops-grid" style={{gridTemplateColumns:'repeat(2,minmax(0,1fr))'}}>
      <section className="ops-panel"><header className="ops-panel-head"><div><h2>Ventas por día</h2><p>Distribución diaria de ventas completadas.</p></div><TrendingUp size={19}/></header>{data.daily_sales.length? <div className="ops-bar-list">{data.daily_sales.map(item=><div className="ops-bar-row" key={item.date}><span>{item.date}</span><div className="ops-bar-track"><div className="ops-bar-fill" style={{width:`${Math.max(2,Number(item.total)/maxDaily*100)}%`}}/></div><strong>{money(item.total)}</strong></div>)}</div>:<div className="ops-empty">No hay ventas en este periodo.</div>}</section>
      <section className="ops-panel"><header className="ops-panel-head"><div><h2>Prendas más vendidas</h2><p>Unidades vendidas por referencia de producto.</p></div><FileBarChart size={19}/></header><div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>PRENDA</th><th>UNIDADES</th><th>VENTA</th></tr></thead><tbody>{data.top_products.map((item,index)=><tr key={`${item.product_name}-${index}`}><td><strong>{item.product_name}</strong></td><td>{item.quantity}</td><td>{money(item.total)}</td></tr>)}</tbody></table>{data.top_products.length===0&&<div className="ops-empty">No hay productos vendidos en este periodo.</div>}</div></section>
    </div>}
    {data&&<section className="ops-panel"><header className="ops-panel-head"><div><h2>Estado del inventario</h2><p>Valoración calculada al costo de compra actual.</p></div></header><div className="ops-grid" style={{gridTemplateColumns:'repeat(2,minmax(0,1fr))'}}><article className="ops-metric"><span>Unidades disponibles</span><strong>{data.inventory_units.toLocaleString('es-CO')}</strong></article><article className="ops-metric"><span>Valor del inventario</span><strong>{money(data.inventory_cost_value)}</strong></article></div></section>}
  </main>
}
