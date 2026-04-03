/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Plus, 
  Trash2, 
  Download, 
  Phone, 
  Mail, 
  Instagram, 
  Brain, 
  FileText,
  User,
  MapPin,
  Calendar,
  Hash,
  Loader2,
  AlertCircle,
  CheckCircle2,
  MessageCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { cn } from './lib/utils';
import { supabase } from './lib/supabase';

interface QuoteItem {
  id: string;
  description: string;
  quantity: number;
  total: number;
}

type Status = 'idle' | 'generating' | 'success' | 'error';

export default function App() {
  const [quoteNumber, setQuoteNumber] = useState('032601');
  const [date, setDate] = useState(new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' }));
  const [clientName, setClientName] = useState('Nombre del Cliente');
  const [province, setProvince] = useState('Provincia');
  const [district, setDistrict] = useState('Distrito');
  const [clientPhone, setClientPhone] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'CRC'>('USD');
  const [phone, setPhone] = useState('(+506) 8890 1441');
  const [logo, setLogo] = useState<string | null>(null);
  const [items, setItems] = useState<QuoteItem[]>([
    { id: '1', description: '', quantity: 1, total: 0 }
  ]);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const quoteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profile')
        .select('logo_url')
        .maybeSingle();
      
      if (data && data.logo_url) {
        setLogo(data.logo_url);
      }
    } catch (err) {
      console.error('Error fetching profile:', err);
    }
  };

  const addItem = () => {
    setItems([...items, { id: Math.random().toString(36).substr(2, 9), description: '', quantity: 1, total: 0 }]);
  };

  const removeItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter(item => item.id !== id));
    }
  };

  const updateItem = (id: string, field: keyof QuoteItem, value: string | number) => {
    setItems(items.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `logo-${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('logos')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('logos')
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from('profile')
        .upsert({ 
          id: '00000000-0000-0000-0000-000000000000',
          logo_url: publicUrl,
          updated_at: new Date().toISOString()
        });

      if (updateError) throw updateError;

      setLogo(publicUrl);
    } catch (error) {
      console.error('Error uploading logo:', error);
      alert('Error al subir el logo');
    } finally {
      setIsUploading(false);
    }
  };

  const removeLogo = async () => {
    setIsUploading(true);
    try {
      const { error } = await supabase
        .from('profile')
        .upsert({ 
          id: '00000000-0000-0000-0000-000000000000',
          logo_url: null,
          updated_at: new Date().toISOString()
        });
      if (error) throw error;
      setLogo(null);
    } catch (error) {
      console.error('Error removing logo:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const subtotal = items.reduce((acc, item) => acc + (Number(item.total) || 0), 0);
  const iva = subtotal * 0.13;
  const total = subtotal + iva;

  const currencySymbol = currency === 'USD' ? '$' : '₡';
  const currencyName = currency === 'USD' ? 'Dólares' : 'Colones';

  const formatCurrency = (amount: number) => {
    const formatted = new Intl.NumberFormat('es-CR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
    return `${currencySymbol}${formatted}`;
  };

  const downloadPDF = async () => {
    if (!quoteRef.current) return;
    
    setStatus('generating');
    setErrorMessage('');

    try {
      const element = quoteRef.current;
      
      // Create a container to isolate the clone and prevent layout/clipping issues
      const container = document.createElement('div');
      Object.assign(container.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        width: '800px',
        height: '1131px', // A4 aspect ratio @ 96 DPI
        zIndex: '-9999',
        overflow: 'hidden',
        backgroundColor: '#ffffff'
      });
      
      // Clone the element for capture
      const clone = element.cloneNode(true) as HTMLDivElement;
      
      // Remove layout-affecting classes and force exact dimensions
      clone.classList.remove('mx-auto', 'max-w-[800px]', 'aspect-[1/1.414]', 'rounded-sm', 'border', 'shadow-sm');
      
      Object.assign(clone.style, {
        position: 'relative',
        top: '0',
        left: '0',
        width: '800px',
        height: '1131px',
        margin: '0',
        padding: '0',
        transform: 'none',
        boxShadow: 'none',
        border: 'none',
        display: 'flex',
        flexDirection: 'column',
        visibility: 'visible'
      });
      
      container.appendChild(clone);
      document.body.appendChild(container);

      // Small delay to ensure everything is rendered in the clone
      await new Promise(resolve => setTimeout(resolve, 500));

      // Use toPng from html-to-image which is robust against modern CSS
      const dataUrl = await toPng(clone, {
        width: 800,
        height: 1131,
        quality: 1,
        pixelRatio: 2, // High resolution
        backgroundColor: '#ffffff',
        cacheBust: true,
        style: {
          // Force standard color space
          colorInterpolation: 'sRGB'
        }
      });

      // Clean up
      document.body.removeChild(container);

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      pdf.save(`Cotizacion_${quoteNumber}.pdf`);
      
      setStatus('success');
      setTimeout(() => setStatus('idle'), 3000);
    } catch (error) {
      console.error('Error generating PDF:', error);
      setStatus('error');
      const msg = error instanceof Error ? error.message : 'Error desconocido';
      setErrorMessage(`Error: ${msg.substring(0, 50)}...`);
      setTimeout(() => setStatus('idle'), 6000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 font-sans text-slate-900">
      {/* Notifications */}
      <AnimatePresence>
        {status !== 'idle' && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none"
          >
            <div className={cn(
              "px-6 py-3 rounded-full shadow-lg flex items-center gap-3 text-sm font-bold border",
              status === 'generating' && "bg-blue-50 text-blue-600 border-blue-100",
              status === 'success' && "bg-emerald-50 text-emerald-600 border-emerald-100",
              status === 'error' && "bg-rose-50 text-rose-600 border-rose-100"
            )}>
              {status === 'generating' && <Loader2 className="w-4 h-4 animate-spin" />}
              {status === 'success' && <CheckCircle2 className="w-4 h-4" />}
              {status === 'error' && <AlertCircle className="w-4 h-4" />}
              {status === 'generating' && "Generando PDF..."}
              {status === 'success' && "¡PDF descargado con éxito!"}
              {status === 'error' && (
                <div className="flex flex-col">
                  <span>No se pudo generar el PDF</span>
                  <span className="text-[10px] opacity-70 font-normal">{errorMessage}</span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Editor Panel */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-[#005160]">
              <FileText className="w-5 h-5" />
              Datos de la Cotización
            </h2>
            
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <Plus className="w-3 h-3" /> Logo Personalizado
                </label>
                <div className="flex items-center gap-4">
                  <input 
                    type="file" 
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                    id="logo-upload"
                  />
                  <label 
                    htmlFor="logo-upload"
                    className={cn(
                      "flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-100 transition-all text-sm text-slate-600 flex items-center justify-center gap-2",
                      isUploading && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : (logo ? 'Cambiar Logo' : 'Seleccionar Logo')}
                  </label>
                  {logo && (
                    <button 
                      onClick={removeLogo}
                      disabled={isUploading}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-all disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Hash className="w-3 h-3" /> N° Cotización
                  </label>
                  <input 
                    type="text" 
                    value={quoteNumber} 
                    onChange={(e) => setQuoteNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#2fc4b2] outline-none transition-all text-slate-800 caret-[#005160]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Fecha
                  </label>
                  <input 
                    type="text" 
                    value={date} 
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#2fc4b2] outline-none transition-all text-slate-800 caret-[#005160]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <User className="w-3 h-3" /> Nombre del Cliente
                </label>
                <input 
                  type="text" 
                  value={clientName} 
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#2fc4b2] outline-none transition-all text-slate-800 caret-[#005160]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Provincia
                  </label>
                  <input 
                    type="text" 
                    value={province} 
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#2fc4b2] outline-none transition-all text-slate-800 caret-[#005160]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> Distrito
                  </label>
                  <input 
                    type="text" 
                    value={district} 
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#2fc4b2] outline-none transition-all text-slate-800 caret-[#005160]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <Phone className="w-3 h-3" /> Teléfono del Cliente
                </label>
                <input 
                  type="text" 
                  value={clientPhone} 
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#2fc4b2] outline-none transition-all text-slate-800 caret-[#005160]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                  <Hash className="w-3 h-3" /> Moneda de la Cotización
                </label>
                <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200">
                  <button
                    onClick={() => setCurrency('USD')}
                    className={cn(
                      "flex-1 py-2 text-xs font-bold rounded-lg transition-all",
                      currency === 'USD' ? "bg-white text-[#2fc4b2] shadow-sm" : "text-slate-500 hover:text-slate-700"
                    )}
                  >
                    USD ($)
                  </button>
                  <button
                    onClick={() => setCurrency('CRC')}
                    className={cn(
                      "flex-1 py-2 text-xs font-bold rounded-lg transition-all",
                      currency === 'CRC' ? "bg-white text-[#2fc4b2] shadow-sm" : "text-slate-500 hover:text-slate-700"
                    )}
                  >
                    CRC (₡)
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold flex items-center gap-2 text-[#005160]">
                <Plus className="w-5 h-5" />
                Servicios
              </h2>
              <button 
                onClick={addItem}
                className="p-2 bg-[#2fc4b2]/10 text-[#2fc4b2] rounded-full hover:bg-[#2fc4b2]/20 transition-colors"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              <AnimatePresence initial={false}>
                {items.map((item) => (
                  <motion.div 
                    key={item.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-3 relative group"
                  >
                    <button 
                      onClick={() => removeItem(item.id)}
                      className="absolute -top-2 -right-2 p-1.5 bg-rose-50 text-rose-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm border border-rose-100"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    
                    <input 
                      placeholder="Descripción del servicio"
                      value={item.description}
                      onChange={(e) => updateItem(item.id, 'description', e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#2fc4b2] outline-none text-sm text-slate-800 caret-[#005160]"
                    />
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Cant.</label>
                        <input 
                          type="number"
                          value={item.quantity}
                          onChange={(e) => updateItem(item.id, 'quantity', Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#2fc4b2] outline-none text-sm text-slate-800 caret-[#005160]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">Total ({currencySymbol})</label>
                        <input 
                          type="number"
                          value={item.total}
                          onChange={(e) => updateItem(item.id, 'total', Number(e.target.value))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#2fc4b2] outline-none text-sm text-slate-800 caret-[#005160]"
                        />
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          <button 
            onClick={downloadPDF}
            disabled={status === 'generating'}
            className={cn(
              "w-full py-4 bg-brand-gradient text-white rounded-2xl font-bold flex items-center justify-center gap-3 hover:opacity-90 transition-all shadow-lg shadow-[#2fc4b2]/20 active:scale-[0.98]",
              status === 'generating' && "opacity-70 cursor-not-allowed"
            )}
          >
            {status === 'generating' ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <Download className="w-6 h-6" />
            )}
            {status === 'generating' ? "Generando..." : "Descargar Cotización PDF"}
          </button>
        </div>

        {/* Preview Panel */}
        <div className="lg:col-span-7">
          <div className="sticky top-8">
            <div className="mb-4 flex justify-between items-center px-2">
              <span className="text-sm font-medium text-slate-400 uppercase tracking-widest">Vista Previa</span>
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-400" />
                <div className="w-3 h-3 rounded-full bg-amber-400" />
                <div className="w-3 h-3 rounded-full bg-emerald-400" />
              </div>
            </div>
            
            {/* The actual quote element to capture */}
            <div 
              ref={quoteRef}
              data-quote-container
              className="bg-white rounded-sm overflow-hidden aspect-[1/1.414] w-full max-w-[800px] mx-auto flex flex-col border border-slate-100"
              style={{ minHeight: '1123px' }} // A4 ratio
            >
              {/* Header */}
              <div className="bg-brand-gradient py-12 px-12 text-white flex justify-between items-center relative overflow-hidden">
                <div className="relative z-10">
                  <h1 className="text-4xl font-black tracking-tight leading-none uppercase mb-1">
                    Cotización de Servicios
                  </h1>
                  <p className="text-sm font-light opacity-90 tracking-[0.15em] uppercase">
                    CONSULTORIO DE PSICOLOGÍA PSICOSINAPSIS
                  </p>
                </div>
                <div className="relative z-10">
                  <div className="bg-white/15 p-3 rounded-2xl backdrop-blur-sm flex items-center justify-center overflow-hidden w-20 h-20 border border-white/20 shadow-lg">
                    {logo ? (
                      <img src={logo} alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                    ) : (
                      <Brain className="w-12 h-12 text-white" strokeWidth={1.5} />
                    )}
                  </div>
                </div>
                
                {/* Abstract background pattern - simplified for PDF compatibility */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20" />
                <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full -ml-10 -mb-10" />
              </div>

              <div className="px-12 pt-10 pb-8 flex-1 flex flex-col">
                {/* Meta Info */}
                <div className="flex justify-between mb-8">
                  <div className="bg-slate-100 px-6 py-2 rounded-full text-slate-600 font-bold text-sm">
                    Cotización #{quoteNumber}
                  </div>
                  <div className="bg-slate-100 px-6 py-2 rounded-full text-slate-600 font-bold text-sm">
                    Fecha: {date}
                  </div>
                </div>

                {/* Client Info */}
                <div className="mb-8 space-y-1">
                  <p className="text-lg font-bold text-slate-800">{clientName}</p>
                  <p className="text-slate-500 font-medium">{province} y {district} del Cliente</p>
                  {clientPhone && (
                    <p className="text-slate-500 font-medium flex items-center gap-2">
                      <Phone className="w-3 h-3 text-teal-600" /> {clientPhone}
                    </p>
                  )}
                </div>

                <div className="w-full h-[2px] bg-brand-gradient mb-8 rounded-full opacity-30" />

                {/* Table */}
                <div className="flex-1">
                  <div className="grid grid-cols-12 gap-4 mb-6">
                    <div className="col-span-7 bg-brand-gradient text-white py-3 px-6 rounded-full text-center font-black text-xs uppercase tracking-widest">
                      Descripción
                    </div>
                    <div className="col-span-2 bg-brand-gradient text-white py-3 px-2 rounded-full text-center font-black text-xs uppercase tracking-widest">
                      Cantidad
                    </div>
                    <div className="col-span-3 bg-brand-gradient text-white py-3 px-2 rounded-full text-center font-black text-xs uppercase tracking-widest">
                      Total ({currencySymbol})
                    </div>
                  </div>

                  <div className="space-y-3">
                    {items.map((item) => (
                      <div key={item.id} className="grid grid-cols-12 gap-4">
                        <div className="col-span-7 bg-slate-100 py-3 px-6 rounded-full text-slate-700 font-medium text-sm min-h-[44px]">
                          {item.description || '...'}
                        </div>
                        <div className="col-span-2 bg-slate-100 py-3 px-2 rounded-full text-center text-slate-700 font-bold text-sm min-h-[44px]">
                          {item.quantity}
                        </div>
                        <div className="col-span-3 bg-slate-100 py-3 px-2 rounded-full text-center text-slate-700 font-bold text-sm min-h-[44px]">
                          {formatCurrency(item.total)}
                        </div>
                      </div>
                    ))}
                    
                    {/* Empty rows to match the aesthetic if few items */}
                    {Array.from({ length: Math.max(0, 5 - items.length) }).map((_, i) => (
                      <div key={`empty-${i}`} className="grid grid-cols-12 gap-4 opacity-40">
                        <div className="col-span-7 bg-slate-100 py-3 rounded-full min-h-[44px]" />
                        <div className="col-span-2 bg-slate-100 py-3 rounded-full min-h-[44px]" />
                        <div className="col-span-3 bg-slate-100 py-3 rounded-full min-h-[44px]" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="w-full h-[2px] bg-brand-gradient my-8 rounded-full opacity-30" />

                {/* Footer Totals */}
                <div className="flex justify-end mb-8">
                  <div className="w-64 space-y-3">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                      <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Subtotal</span>
                      <span className="text-sm font-bold text-slate-700">{formatCurrency(subtotal)}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                      <span className="text-xs font-black text-slate-400 uppercase tracking-widest">I.V.A (13%)</span>
                      <span className="text-sm font-bold text-slate-700">{formatCurrency(iva)}</span>
                    </div>
                    <div className="flex justify-between items-center bg-slate-50 p-3 rounded-xl">
                      <span className="text-sm font-black text-[#005160] uppercase tracking-widest">Total</span>
                      <span className="text-lg font-black text-[#005160]">{formatCurrency(total)}</span>
                    </div>
                  </div>
                </div>

                {/* Contact Footer */}
                <div className="bg-brand-gradient rounded-2xl p-4 flex justify-around items-center text-white text-[11px] font-bold uppercase tracking-widest">
                  <div className="flex items-center gap-2">
                    <div className="bg-white p-1.5 rounded-full shadow-sm flex items-center justify-center">
                      <MessageCircle className="w-3.5 h-3.5 text-[#2fc4b2]" />
                    </div>
                    <span>{phone}</span>
                  </div>
                  
                  <div className="w-[2px] h-6 bg-[#d4ff00] opacity-90" />
                  
                  <div className="flex items-center gap-2">
                    <div className="bg-white p-1.5 rounded-full shadow-sm flex items-center justify-center">
                      <Mail className="w-3.5 h-3.5 text-[#2fc4b2]" />
                    </div>
                    <span>psicosinapsiscr@gmail.com</span>
                  </div>
                  
                  <div className="w-[2px] h-6 bg-[#d4ff00] opacity-90" />
                  
                  <div className="flex items-center gap-2">
                    <div className="bg-white p-1.5 rounded-full shadow-sm flex items-center justify-center">
                      <Instagram className="w-3.5 h-3.5 text-[#2fc4b2]" />
                    </div>
                    <span>psicosinapsiscr</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}</style>
    </div>
  );
}
