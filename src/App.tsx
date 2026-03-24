import React, { useState, useEffect } from 'react';

const TailwindLink = () => (
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@2.2.19/dist/tailwind.min.css" />
);

// --- CONFIGURACIÓN DE LINKS ---
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx7e557PJC0UNPX9rDoTGxuLaXlR_T4pEzI9eChibpAzKJEo9miVkjELsHhb6DbPowf/exec";
const SHEET_MAESTRO_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSiBNAaw02a4HJK-7ixPbSJjjAqYJj5tKRZh4l85EVoo7HAbr0WLWB1Ms6CoVGWmKRcrwZfXNrEqw_1/pub?gid=0&single=true&output=csv";
const SHEET_HISTORIAL_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSiBNAaw02a4HJK-7ixPbSJjjAqYJj5tKRZh4l85EVoo7HAbr0WLWB1Ms6CoVGWmKRcrwZfXNrEqw_1/pub?gid=1578914054&single=true&output=csv";

interface Ruta {
  id: string; chofer: string; patente: string; tipo: string; vehiculo: string;
  pedidos?: string; am10?: string; am13?: string; cel?: string; alerta?: boolean; fecha?: string;
}

export default function App() {
  const [view, setView] = useState<'menu' | 'carga' | 'historial'>('menu');
  const [maestro, setMaestro] = useState<Ruta[]>([]);
  const [despacho, setDespacho] = useState<Ruta[]>([]);
  const [historialData, setHistorialData] = useState<Ruta[]>([]);
  const [rawInput, setRawInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [fechaFiltro, setFechaFiltro] = useState('');

  useEffect(() => {
    fetch(SHEET_MAESTRO_URL)
      .then(res => res.text())
      .then(text => {
        const lineas = text.split('\n').slice(1);
        const data = lineas.map(l => {
          const [id, chofer, patente, tipo, vehiculo] = l.split(',');
          return { id: id?.trim(), chofer: chofer?.trim(), patente: patente?.trim(), tipo: tipo?.trim(), vehiculo: vehiculo?.trim() };
        }).filter(r => r.id);
        setMaestro(data);
        setLoading(false);
      });
  }, []);

  const cargarHistorial = () => {
    setLoading(true);
    fetch(SHEET_HISTORIAL_URL)
      .then(res => res.text())
      .then(text => {
        const lineas = text.split('\n').slice(1);
        const data = lineas.map(l => {
          const [fecha, cel, id, chofer, patente, pedidos, am10, am13] = l.split(',');
          return { fecha, cel, id, chofer, patente, pedidos, am10, am13, vehiculo: '' };
        }).reverse(); // Más nuevo primero (pero orden ascendente por ruta dentro de cada día)
        setHistorialData(data);
        setLoading(false);
      }).catch(() => setLoading(false));
  };

  const procesarDatos = () => {
    const lineas = rawInput.split('\n').filter(l => l.trim() !== '');
    const nuevas: Ruta[] = lineas.map(linea => {
        const [id, pedidos] = linea.split(',');
        const master = maestro.find(m => m.id === id);
        return {
            id, pedidos,
            chofer: master ? master.chofer : 'ASIGNAR CHOFER',
            patente: master ? master.patente : '---',
            tipo: master ? master.tipo : '?',
            vehiculo: master ? master.vehiculo : '---',
            cel: id, alerta: !master, am10: '', am13: ''
        };
    });
    // ORDEN ASCENDENTE (Ruta 1 arriba)
    setDespacho(nuevas.sort((a,b) => Number(a.id) - Number(b.id)));
    setRawInput('');
  };

  const guardar = async () => {
    if (!window.confirm(`¿Subir ${despacho.length} rutas al historial?`)) return;
    setEnviando(true);
    try {
      await fetch(SCRIPT_URL, { method: 'POST', mode: 'no-cors', body: JSON.stringify(despacho) });
      alert("✅ Historial actualizado.");
      setDespacho([]);
      setView('menu');
    } catch (e) { alert("❌ Error de red"); }
    setEnviando(false);
  };

  const filtrarHistorial = (h: Ruta) => {
    if (!fechaFiltro) return true;
    const [year, month, day] = fechaFiltro.split('-');
    const fechaFormateada = `${parseInt(day)}/${parseInt(month)}/${year}`;
    return h.fecha?.includes(fechaFormateada) || h.fecha?.includes(fechaFiltro);
  };

  // Función para ordenar el historial (Más nuevo arriba, luego ascendente por ruta)
  const obtenerHistorialOrdenado = () => {
    return historialData
      .filter(filtrarHistorial)
      .sort((a, b) => {
        // Primero, ordenar por fecha descendente (más nuevo arriba)
        const fechaA = a.fecha?.split(' ')[0] || '';
        const fechaB = b.fecha?.split(' ')[0] || '';
        if (fechaA !== fechaB) {
          // Parsear fechas DD/MM/YYYY para comparar
          const [diaA, mesA, anioA] = fechaA.split('/');
          const [diaB, mesB, anioB] = fechaB.split('/');
          const timestampA = new Date(`${anioA}-${mesA}-${diaA}`).getTime();
          const timestampB = new Date(`${anioB}-${mesB}-${diaB}`).getTime();
          return timestampB - timestampA;
        }
        // Si la fecha es la misma, ordenar por ruta ascendente (Ruta 1 arriba)
        return Number(a.id) - Number(b.id);
      });
  };

  if (loading) return <div className="p-20 text-center font-black animate-pulse text-blue-900 uppercase tracking-widest text-[10px]">Sincronizando Base de Datos...</div>;

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-900">
      <TailwindLink />
      
      {/* HEADER */}
      <div className="bg-blue-900 p-4 shadow-lg flex justify-between items-center sticky top-0 z-50">
        <h1 className="text-white font-black italic text-xs uppercase" onClick={() => setView('menu')}>Antigravity Ops</h1>
        {view !== 'menu' && <button onClick={() => setView('menu')} className="text-white text-[9px] font-black border border-white/20 px-3 py-1.5 rounded-full uppercase bg-white/10 transition-all active:scale-95">Inicio</button>}
      </div>

      {/* MENU PRINCIPAL */}
      {view === 'menu' && (
        <div className="p-6 max-w-md mx-auto space-y-5 pt-20">
          <button onClick={() => setView('carga')} className="w-full bg-white p-10 rounded-[3rem] shadow-xl border-b-[10px] border-blue-800 flex flex-col items-center active:scale-95 transition-all group">
            <span className="text-5xl mb-4 group-hover:scale-110 transition-transform">🚛</span>
            <span className="font-black text-blue-900 text-xl uppercase tracking-tighter">Generar Despacho</span>
            <p className="text-[10px] text-slate-400 font-bold uppercase mt-2 italic">Carga diaria de rutas</p>
          </button>

          <button onClick={() => { setView('historial'); cargarHistorial(); }} className="w-full bg-white p-10 rounded-[3rem] shadow-xl border-b-[10px] border-emerald-600 flex flex-col items-center active:scale-95 transition-all group">
            <span className="text-5xl mb-4 group-hover:scale-110 transition-transform">📅</span>
            <span className="font-black text-emerald-800 text-xl uppercase tracking-tighter text-center leading-none">Ver Historial</span>
            <p className="text-[10px] text-slate-400 font-bold uppercase mt-2 text-center italic">Consulta por fecha</p>
          </button>
        </div>
      )}

      {/* VISTA CARGA */}
      {view === 'carga' && (
        <div className="p-4 max-w-md mx-auto space-y-4">
           <div className="bg-white p-6 rounded-[2.5rem] shadow-xl border-2 border-blue-50">
              <textarea className="w-full p-4 bg-slate-50 rounded-2xl text-xs font-mono mb-4 h-24 border outline-none focus:ring-2 focus:ring-blue-600 transition-all" placeholder="Pega el CSV aquí..." value={rawInput} onChange={e => setRawInput(e.target.value)} />
              <button onClick={procesarDatos} className="w-full bg-blue-700 text-white font-black py-4 rounded-2xl shadow-lg active:scale-95 transition-all uppercase text-xs tracking-widest">Cargar Planilla</button>
           </div>
           
           <div className="space-y-4">
              {despacho.map((r, i) => (
                <div key={i} className={`p-5 rounded-[2.5rem] bg-white shadow-md border-l-[12px] relative transition-all ${r.alerta ? 'border-red-500' : 'border-blue-800'}`}>
                    <div className="flex justify-between items-start border-b border-slate-100 pb-3 mb-3 pr-6">
                        <div className="flex-1">
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded ${r.alerta ? 'bg-red-200 text-red-700' : 'bg-blue-100 text-blue-800'}`}>R{r.id}</span>
                            <p className="font-black uppercase text-sm mt-1 leading-tight">{r.chofer}</p>
                            <p className="text-[9px] text-slate-400 font-bold uppercase">Patente: {r.patente} • CEL: {r.cel}</p>
                        </div>
                        <p className="text-3xl font-black text-blue-900 leading-none">{r.pedidos}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                       <input type="number" placeholder="10AM" className="p-3 bg-slate-50 rounded-xl text-center font-black border outline-none text-sm focus:ring-1 focus:ring-blue-500 transition-all" value={r.am10} onChange={e=>{const n=[...despacho]; n[i].am10=e.target.value; setDespacho(n)}}/>
                       <input type="number" placeholder="13PM" className="p-3 bg-slate-50 rounded-xl text-center font-black border outline-none text-sm focus:ring-1 focus:ring-blue-500 transition-all" value={r.am13} onChange={e=>{const n=[...despacho]; n[i].am13=e.target.value; setDespacho(n)}}/>
                    </div>
                </div>
              ))}
           </div>
           {despacho.length > 0 && (
             <button onClick={guardar} disabled={enviando} className="w-full bg-emerald-600 text-white font-black py-5 rounded-[2rem] shadow-2xl uppercase tracking-widest mt-8 sticky bottom-4 transition-all active:scale-95 disabled:bg-slate-400">
               {enviando ? 'GUARDANDO...' : 'FINALIZAR Y GUARDAR'}
             </button>
           )}
        </div>
      )}

      {/* VISTA HISTORIAL */}
      {view === 'historial' && (
        <div className="p-4 max-w-md mx-auto space-y-4">
          <div className="bg-white p-4 rounded-3xl shadow-lg border-2 border-emerald-50 sticky top-16 z-40">
            <p className="text-[10px] font-black text-slate-400 uppercase mb-2 ml-2 tracking-tighter">Filtrar historial por día:</p>
            <div className="flex gap-2">
              <input type="date" className="flex-1 p-3 rounded-2xl bg-slate-50 font-black text-xs border border-emerald-100 uppercase outline-none" value={fechaFiltro} onChange={e => setFechaFiltro(e.target.value)} />
              {fechaFiltro && <button onClick={() => setFechaFiltro('')} className="bg-red-50 text-red-500 font-black text-xs px-4 rounded-2xl border border-red-100 uppercase transition-all active:scale-95">X</button>}
            </div>
          </div>
          
          <div className="space-y-3 pb-20">
            {obtenerHistorialOrdenado().map((h, i) => (
              <div key={i} className="bg-white p-5 rounded-3xl shadow-sm border-r-[10px] border-emerald-500 flex justify-between items-center transition-all">
                <div className="flex-1">
                  <div className="flex gap-2 items-center mb-1">
                    <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded uppercase tracking-tighter">{h.fecha?.split(' ')[0]}</span>
                    <span className="text-[9px] font-black text-slate-300 uppercase tracking-tighter">R{h.id}</span>
                  </div>
                  <p className="font-black text-xs uppercase text-slate-700 leading-none">{h.chofer}</p>
                  <p className="text-[9px] font-bold text-slate-400 uppercase mt-1 tracking-tight">CEL: {h.cel} • {h.patente}</p>
                </div>
                <div className="text-right ml-4">
                  <p className="text-2xl font-black text-emerald-700 leading-none">{h.pedidos}</p>
                  <p className="text-[8px] font-black text-slate-300 uppercase mt-1 tracking-tighter">Bultos</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}