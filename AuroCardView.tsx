
import React, { useState, useEffect, useRef } from 'react';
import { Character, AuroCardData } from '../types';
import { FirebaseService } from '../services/firebaseService';
import { GeminiService } from '../services/geminiService';

interface AuroCardViewProps {
  character: Character;
  onClose: () => void;
  firebaseService: FirebaseService;
}

// --- TYPES ---
type CardType = 'ai' | 'template';

interface CardStyle {
    id: string;
    type: CardType;
    name: string;
    icon: string;
    prompt?: string; // Only for AI
    templateId?: string; // Only for Templates
}

// 1. STYLES CONFIGURATION (AI + TEMPLATES)
const CARD_STYLES: CardStyle[] = [
    // --- TEMPLATES (INSTANT - CSS BASED) ---
    {
        id: 'tpl_trading',
        type: 'template',
        name: 'Trading Card',
        icon: 'fa-bolt',
        templateId: 'trading'
    },
    {
        id: 'tpl_polaroid',
        type: 'template',
        name: 'Polaroid',
        icon: 'fa-image',
        templateId: 'polaroid'
    },
    {
        id: 'tpl_ssr',
        type: 'template',
        name: 'SSR Game',
        icon: 'fa-dragon',
        templateId: 'ssr'
    },
    
    // --- AI STYLES (GENERATE - GEMINI) ---
    { 
        id: 'ai_chibi', 
        type: 'ai',
        name: 'Chibi Cute', 
        icon: 'fa-wand-magic-sparkles', 
        prompt: `Phong cách Chibi Dễ Thương (Cute Chibi Art). Tỷ lệ 1:1. Nhân vật đầu to thân nhỏ, màu pastel tươi sáng. Nền đơn giản.` 
    },
    { 
        id: 'ai_magazine', 
        type: 'ai',
        name: 'Tạp Chí', 
        icon: 'fa-newspaper', 
        prompt: `Phong cách Bìa Tạp Chí Thời Trang (Fashion Magazine). Tỷ lệ 1:1. Chân dung thần thái, typography hiện đại, nền graphic design.` 
    },
    { 
        id: 'ai_sketch', 
        type: 'ai',
        name: 'Phác Thảo', 
        icon: 'fa-pencil', 
        prompt: `Phong cách Phác Thảo Chì (Sketch Art). Tỷ lệ 1:1. Nét vẽ tay, đơn sắc hoặc màu nước nhẹ, nghệ thuật.` 
    }
];

// 2. TEXT LAYOUTS (Only for AI Mode to guide composition)
const TEXT_LAYOUTS = [
    { id: 'bottom-left', name: 'Góc Trái', icon: 'fa-align-left', aiInstruction: "IMPORTANT: Leave the BOTTOM-LEFT area (30%) empty/clean (Negative Space) for text overlay." },
    { id: 'bottom-center', name: 'Ở Giữa', icon: 'fa-align-center', aiInstruction: "IMPORTANT: Leave the BOTTOM area empty/dark/blurred for text box." },
    { id: 'center-float', name: 'Nổi Bật', icon: 'fa-crosshairs', aiInstruction: "IMPORTANT: Center character perfectly. Darken edges for text pop." },
    { id: 'side-right', name: 'Cột Phải', icon: 'fa-align-right', aiInstruction: "IMPORTANT: Shift character LEFT. Leave RIGHT column empty for text." },
];

// 3. TEXT COLORS
const TEXT_COLORS = [
    { id: 'white', bg: 'bg-white', text: 'text-white', label: 'Trắng' },
    { id: 'black', bg: 'bg-slate-900', text: 'text-slate-900', label: 'Đen' },
    { id: 'indigo', bg: 'bg-indigo-500', text: 'text-indigo-600', label: 'Indigo' },
    { id: 'rose', bg: 'bg-rose-500', text: 'text-rose-500', label: 'Rose' },
    { id: 'amber', bg: 'bg-amber-400', text: 'text-amber-500', label: 'Gold' },
];

const AuroCardView: React.FC<AuroCardViewProps> = ({ character, onClose, firebaseService }) => {
  const [token, setToken] = useState<string | null>(null);
  
  // Design State
  const [selectedStyleId, setSelectedStyleId] = useState('tpl_trading');
  const [layoutId, setLayoutId] = useState('bottom-left');
  const [colorId, setColorId] = useState('white');
  
  // AI Generation State
  const [aiCardImage, setAiCardImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingToken, setIsLoadingToken] = useState(true);
  const [isCapturing, setIsCapturing] = useState(false);
  
  const cardRef = useRef<HTMLDivElement>(null);
  const geminiRef = useRef<GeminiService | null>(null);
  if (!geminiRef.current) geminiRef.current = new GeminiService();

  useEffect(() => {
    const initCard = async () => {
        try {
            const newToken = await firebaseService.publishCharacterCard(character);
            setToken(newToken);
        } catch (e) {
            console.error(e);
            alert("Lỗi tạo thẻ bài. Vui lòng thử lại.");
            onClose();
        } finally {
            setIsLoadingToken(false);
        }
    };
    initCard();
  }, []);

  const qrUrl = token ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${token}&color=2f2f4f&bgcolor=ffffff&margin=2` : '';
  const currentStyle = CARD_STYLES.find(s => s.id === selectedStyleId) || CARD_STYLES[0];
  const currentColor = TEXT_COLORS.find(c => c.id === colorId) || TEXT_COLORS[0];

  const handleGenerateAI = async () => {
      if (currentStyle.type !== 'ai' || !geminiRef.current) return;
      const selectedLayout = TEXT_LAYOUTS.find(l => l.id === layoutId);

      setIsGenerating(true);
      try {
          const combinedPrompt = `${currentStyle.prompt}\n\n${selectedLayout?.aiInstruction || ''}`;
          // Pass original avatar for image-to-image generation
          const result = await geminiRef.current.generateCardArt(character.avatar, combinedPrompt);
          if (result) {
              setAiCardImage(result);
          } else {
              alert("AI chưa vẽ được. Thử lại nhé!");
          }
      } catch (e) {
          console.error(e);
          alert("Lỗi kết nối AI.");
      } finally {
          setIsGenerating(false);
      }
  };

  const handleDownload = async () => {
      if (!cardRef.current || isCapturing) return;
      setIsCapturing(true);
      try {
          const html2canvas = (window as any).html2canvas;
          if (!html2canvas) { alert("Lỗi thư viện."); return; }

          const canvas = await html2canvas(cardRef.current, {
              scale: 2, 
              useCORS: true, 
              allowTaint: true, 
              backgroundColor: null,
              logging: false,
              width: 420,
              height: 420
          });

          const link = document.createElement('a');
          link.download = `AuroCard_${character.name.replace(/\s+/g,'_')}.png`;
          link.href = canvas.toDataURL('image/png', 1.0);
          link.click();
      } catch (e) {
          console.error(e);
          alert("Lỗi khi lưu ảnh.");
      } finally {
          setIsCapturing(false);
      }
  };

  // --- BRAND LOGO (Gradient & Glass) ---
  const BrandLogo = () => (
      <div className="absolute top-4 right-4 z-30 bg-white/20 backdrop-blur-md border border-white/30 p-2 px-3 rounded-xl shadow-lg flex flex-col items-center group animate-in zoom-in duration-500">
          <span className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 uppercase tracking-tighter leading-none drop-shadow-sm">AURO</span>
          <div className="h-[1px] w-full bg-white/40 my-0.5"></div>
          <span className="text-[6px] font-bold text-slate-800 uppercase tracking-[0.2em]">WORLD CARD</span>
      </div>
  );

  // --- RENDER: AI CARD CONTENT ---
  const renderAiContent = () => {
      const textColorClass = currentColor.text;
      
      const commonContent = (
          <>
              <h2 className={`text-4xl font-black uppercase leading-none tracking-tighter drop-shadow-md mb-1 ${textColorClass}`}>{character.name}</h2>
              <div className="flex items-center gap-2 mb-2">
                  <span className="text-[10px] font-bold bg-white/20 backdrop-blur-md text-white px-2 py-0.5 rounded border border-white/20">LV.{Math.floor(character.relationshipScore/100)+1}</span>
                  <span className={`text-[11px] font-bold uppercase tracking-widest ${textColorClass} opacity-90`}>{character.status || 'Character'}</span>
              </div>
              <p className={`text-[11px] font-medium leading-relaxed line-clamp-3 opacity-90 ${textColorClass} mb-3 drop-shadow-sm`}>
                  "{character.description.substring(0, 80)}..."
              </p>
              <div className="flex items-center gap-2">
                  <div className="p-1 bg-white rounded-lg shadow-sm shrink-0">
                      {token ? <img src={qrUrl} className="w-12 h-12" crossOrigin="anonymous" /> : <div className="w-12 h-12 bg-slate-200"></div>}
                  </div>
                  <div className="flex-1 min-w-0">
                      <p className={`text-[8px] font-bold uppercase opacity-80 ${textColorClass}`}>Summon Code</p>
                      <p className="text-[10px] font-mono font-bold bg-black/20 text-white px-2 py-1 rounded truncate border border-white/10 tracking-widest backdrop-blur-sm">{token || '...'}</p>
                  </div>
              </div>
          </>
      );

      return (
          <>
              {aiCardImage ? (
                  <img src={aiCardImage} className="absolute inset-0 w-full h-full object-cover z-0" crossOrigin="anonymous" />
              ) : (
                  <div className="w-full h-full flex flex-col relative bg-slate-800">
                      <img src={character.avatar} className="w-full h-full object-cover opacity-60 blur-sm" />
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/30 backdrop-blur-sm p-8 text-center">
                          <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center backdrop-blur-md mb-4 animate-bounce border border-white/20">
                               <i className="fa-solid fa-wand-magic-sparkles text-2xl text-white"></i>
                          </div>
                          <h3 className="text-white font-black text-lg uppercase mb-1">AI Mode</h3>
                          <p className="text-white/80 text-[10px]">Bấm "Biến hình" để AI vẽ lại nhân vật & bố cục.</p>
                      </div>
                  </div>
              )}
              
              {/* Layout Logic */}
              {layoutId === 'bottom-left' && <div className="absolute bottom-6 left-6 z-20 w-[75%]">{commonContent}</div>}
              {layoutId === 'bottom-center' && <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-black/80 p-6 pt-16 z-20 text-center flex flex-col items-center">{commonContent}</div>}
              {layoutId === 'center-float' && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-black/40 backdrop-blur-md p-6 rounded-3xl border border-white/20 w-[80%] z-20 text-center">{commonContent}</div>}
              {layoutId === 'side-right' && <div className="absolute top-0 right-0 h-full w-[40%] bg-gradient-to-l from-black/60 p-4 flex flex-col justify-center text-right z-20">{commonContent}</div>}
          </>
      );
  };

  // --- RENDER: TEMPLATE - TRADING CARD (Modern, Neon) ---
  const renderTemplateTrading = () => (
      <div className="w-full h-full relative bg-slate-900 overflow-hidden flex flex-col">
          {/* Background Image */}
          <div className="absolute inset-0 z-0">
              <img src={character.avatar} className="w-full h-full object-cover" crossOrigin="anonymous" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-slate-900/30"></div>
          </div>
          
          {/* Top Bar */}
          <div className="relative z-10 p-4 flex justify-between items-start">
              <div className="bg-emerald-500/90 backdrop-blur-sm text-white px-3 py-1 rounded text-[8px] font-black uppercase tracking-widest border border-white/20 shadow-lg">
                  COLLECTABLE
              </div>
              <div className="w-12 h-12 rounded-full border-2 border-amber-400 bg-black/50 backdrop-blur-md flex items-center justify-center shadow-[0_0_15px_rgba(251,191,36,0.5)]">
                  <span className="text-amber-400 font-black text-xs">Lv.{Math.floor(character.relationshipScore/100)+1}</span>
              </div>
          </div>

          {/* Bottom Info */}
          <div className="mt-auto relative z-10 p-5 pb-6">
              <h2 className="text-4xl font-black text-white uppercase tracking-tighter drop-shadow-lg mb-1 leading-none">{character.name}</h2>
              <div className="h-1 w-16 bg-indigo-500 mb-2 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.8)]"></div>
              
              <div className="flex items-end gap-3">
                  <div className="flex-1 bg-black/40 backdrop-blur-md p-3 rounded-xl border-l-2 border-indigo-500">
                      <p className="text-[9px] text-indigo-200 font-bold uppercase tracking-widest mb-1">{character.status}</p>
                      <p className="text-[10px] text-white/90 line-clamp-2 italic">"{character.openingMessage.substring(0,60)}..."</p>
                  </div>
                  <div className="bg-white p-1 rounded-lg shrink-0 shadow-lg">
                      {token ? <img src={qrUrl} className="w-14 h-14" crossOrigin="anonymous" /> : <div className="w-14 h-14 bg-slate-200"></div>}
                      <p className="text-[6px] text-center font-bold uppercase mt-0.5 tracking-wider text-slate-800">SCAN ME</p>
                  </div>
              </div>
          </div>
          
          {/* Border Overlay */}
          <div className="absolute inset-0 border-[6px] border-slate-800/30 z-20 pointer-events-none rounded-[2rem]"></div>
      </div>
  );

  // --- RENDER: TEMPLATE - POLAROID (Vintage, Sticker) ---
  const renderTemplatePolaroid = () => (
      <div className="w-full h-full bg-[#f0f0f0] relative flex flex-col p-6 shadow-[inset_0_0_60px_rgba(0,0,0,0.05)] justify-center items-center">
          {/* Tape */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 w-32 h-8 bg-rose-200/80 rotate-2 z-20 shadow-sm backdrop-blur-sm opacity-90"></div>
          
          {/* Photo Area */}
          <div className="bg-white p-3 pb-14 shadow-2xl rotate-[-2deg] relative z-10 border border-slate-200 w-full max-w-[340px] flex flex-col">
              <div className="w-full aspect-square bg-slate-100 overflow-hidden relative border border-slate-100 mb-4 grayscale-[10%] contrast-110">
                  <img src={character.avatar} className="w-full h-full object-cover" crossOrigin="anonymous" />
                  <div className="absolute inset-0 shadow-[inset_0_0_40px_rgba(0,0,0,0.2)] pointer-events-none"></div>
              </div>
              
              {/* Handwritten Text Area */}
              <div className="text-center px-2">
                  <h2 className={`text-3xl font-black text-slate-800 uppercase tracking-tighter ${currentColor.text}`}>{character.name}</h2>
                  <div className="flex items-center justify-center gap-2 mt-2">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{token || 'TOKEN'}</p>
                  </div>
              </div>
          </div>

          {/* Bottom Sticker/QR */}
          <div className="absolute bottom-8 right-8 z-30 bg-white p-1.5 rounded-lg shadow-xl rotate-[5deg] border border-slate-100">
               {token ? <img src={qrUrl} className="w-14 h-14" crossOrigin="anonymous" /> : <div className="w-14 h-14 bg-slate-200"></div>}
          </div>
      </div>
  );

  // --- RENDER: TEMPLATE - SSR GAME (Fantasy, Glow) ---
  const renderTemplateSSR = () => (
      <div className="w-full h-full relative bg-black overflow-hidden flex flex-col">
          <img src={character.avatar} className="absolute inset-0 w-full h-full object-cover opacity-90" crossOrigin="anonymous" />
          <div className="absolute inset-0 bg-gradient-to-t from-indigo-950 via-transparent to-indigo-900/40 mix-blend-hard-light"></div>
          
          {/* Particles (Static CSS) */}
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-40"></div>

          {/* SSR Badge */}
          <div className="absolute top-6 left-6 z-20 animate-pulse">
              <div className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-br from-amber-200 via-yellow-400 to-amber-600 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] italic pr-2">
                  SSR
              </div>
          </div>

          {/* Content */}
          <div className="mt-auto relative z-20 p-6">
              <div className="flex items-end justify-between mb-3">
                  <div>
                      <div className="flex items-center gap-2 mb-1">
                          <span className="px-2 py-0.5 bg-indigo-600 text-white text-[8px] font-bold uppercase rounded border border-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.8)]">
                              {character.status}
                          </span>
                      </div>
                      <h2 className="text-4xl font-black text-white uppercase tracking-tighter drop-shadow-[0_0_15px_rgba(79,70,229,1)]">
                          {character.name}
                      </h2>
                  </div>
              </div>

              {/* Stats / Token Box */}
              <div className="bg-black/70 backdrop-blur-md border border-amber-500/30 p-3 rounded-xl flex items-center gap-3 shadow-2xl">
                  <div className="bg-white p-1 rounded shadow-inner shrink-0">
                      {token ? <img src={qrUrl} className="w-12 h-12" crossOrigin="anonymous" /> : <div className="w-12 h-12 bg-slate-200"></div>}
                  </div>
                  <div className="flex-1 min-w-0">
                      <p className="text-[8px] text-amber-300 uppercase tracking-widest mb-0.5">Summon Token</p>
                      <div className="bg-white/10 px-2 py-1 rounded border border-white/10">
                          <p className="text-[10px] font-mono text-white truncate tracking-wider">{token}</p>
                      </div>
                  </div>
              </div>
          </div>
      </div>
  );

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/95 backdrop-blur-xl overflow-y-auto overflow-x-hidden custom-scrollbar">
       
       <div className="min-h-full flex flex-col items-center p-4 py-6 relative z-10">
           
           <div className="text-center text-white/80 animate-in slide-in-from-top-4 mb-4 shrink-0">
               <h2 className="text-xl font-black uppercase tracking-widest text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">Thẻ Triệu Hồi</h2>
               <p className="text-[10px] opacity-70 mt-1">Studio thiết kế thẻ bài (1:1)</p>
           </div>

           {/* --- MAIN CARD WRAPPER (SQUARE 1:1) --- */}
           <div className="relative shrink-0 my-2 transition-transform duration-300 scale-[0.85] xs:scale-[0.9] sm:scale-100 origin-top">
               <div className="relative shadow-[0_20px_60px_rgba(0,0,0,0.5)] group rounded-[2rem]">
                   {/* FIXED SIZE 420x420 for 1:1 Ratio */}
                   <div ref={cardRef} className="relative w-[420px] h-[420px] overflow-hidden bg-white select-none rounded-[2rem] shadow-2xl">
                       
                       {/* RENDER CONTENT BASED ON TYPE */}
                       {currentStyle.type === 'ai' && renderAiContent()}
                       {currentStyle.templateId === 'trading' && renderTemplateTrading()}
                       {currentStyle.templateId === 'polaroid' && renderTemplatePolaroid()}
                       {currentStyle.templateId === 'ssr' && renderTemplateSSR()}

                       {/* BRAND LOGO (Always visible unless Polaroid covers it severely, though polaroid has space) */}
                       {currentStyle.templateId !== 'polaroid' && <BrandLogo />}
                   </div>
                   
                   {/* Loader for AI */}
                   {(isLoadingToken || isGenerating) && (
                       <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 rounded-[2rem]">
                           <div className="flex flex-col items-center p-6 text-center">
                               <div className="w-14 h-14 relative mb-4">
                                   <div className="absolute inset-0 border-4 border-indigo-500 rounded-full animate-ping opacity-20"></div>
                                   <div className="absolute inset-0 border-4 border-t-indigo-500 border-r-transparent border-b-purple-500 border-l-transparent rounded-full animate-spin"></div>
                               </div>
                               <h3 className="text-white font-black uppercase text-xs tracking-widest mb-1">
                                   {isGenerating ? 'AI đang vẽ...' : 'Đang khởi tạo...'}
                               </h3>
                               {isGenerating && <p className="text-white/50 text-[9px] italic mt-1">"Đang căn chỉnh bố cục & chừa chỗ viết chữ..."</p>}
                           </div>
                       </div>
                   )}
               </div>
           </div>

           {/* --- DESIGN CONTROLS SECTION --- */}
           <div className="w-full max-w-[420px] mb-6 relative z-20 space-y-4 bg-slate-800/50 p-4 rounded-3xl border border-white/10 backdrop-blur-sm">
               
               {/* 1. STYLE SELECTOR */}
               <div>
                   <label className="text-[9px] font-black text-white/50 uppercase tracking-widest mb-2 block ml-1"><i className="fa-solid fa-layer-group mr-1"></i> 1. Chọn Mẫu Thẻ</label>
                   <div className="overflow-x-auto custom-scrollbar pb-2">
                       <div className="flex gap-2">
                           {CARD_STYLES.map(s => (
                               <button 
                                   key={s.id}
                                   onClick={() => setSelectedStyleId(s.id)}
                                   className={`flex flex-col items-center gap-1.5 min-w-[70px] p-2 rounded-xl border border-transparent transition-all group ${selectedStyleId === s.id ? 'bg-indigo-600 text-white shadow-lg scale-105' : 'bg-white/5 hover:bg-white/10 text-slate-400'}`}
                               >
                                   <div className="text-lg relative">
                                       <i className={`fa-solid ${s.icon}`}></i>
                                       {s.type === 'ai' && <span className="absolute -top-1 -right-2 text-[6px] bg-amber-500 text-black px-1 rounded font-bold">AI</span>}
                                   </div>
                                   <span className="text-[8px] font-bold uppercase text-center leading-tight">{s.name}</span>
                               </button>
                           ))}
                       </div>
                   </div>
               </div>

               {/* 2. LAYOUT (Conditional for AI) */}
               {currentStyle.type === 'ai' && (
                   <div className="animate-in fade-in">
                        <label className="text-[9px] font-black text-white/50 uppercase tracking-widest mb-2 block ml-1"><i className="fa-solid fa-table-cells mr-1"></i> 2. Bố Cục (AI)</label>
                        <div className="flex gap-2 overflow-x-auto custom-scrollbar pb-2 mb-3">
                           {TEXT_LAYOUTS.map(l => (
                               <button key={l.id} onClick={() => setLayoutId(l.id)} className={`px-3 py-2 rounded-xl text-[9px] font-bold uppercase whitespace-nowrap transition-all ${layoutId === l.id ? 'bg-emerald-600 text-white' : 'bg-white/5 text-slate-400'}`}>{l.name}</button>
                           ))}
                        </div>
                   </div>
               )}
               
               {/* 3. COLORS (Conditional) */}
               <div>
                   <label className="text-[9px] font-black text-white/50 uppercase tracking-widest mb-2 block ml-1"><i className="fa-solid fa-palette mr-1"></i> {currentStyle.type === 'ai' ? '3. Màu Chữ' : '2. Màu Chữ (Polaroid)'}</label>
                   <div className="flex gap-3 overflow-x-auto custom-scrollbar pb-1 px-1">
                       {TEXT_COLORS.map(c => (
                           <button 
                               key={c.id}
                               onClick={() => setColorId(c.id)}
                               className={`w-8 h-8 rounded-full border-2 transition-all shadow-sm ${c.bg} ${colorId === c.id ? 'border-white scale-110 ring-2 ring-white/30' : 'border-transparent opacity-70 hover:opacity-100 hover:scale-105'}`}
                               title={c.label}
                           ></button>
                       ))}
                   </div>
               </div>

           </div>

           {/* --- ACTION BUTTONS --- */}
           <div className="w-full max-w-[320px] relative z-20 mb-6 space-y-3">
               
               {/* AI Generate Button (Only for AI styles) */}
               {currentStyle.type === 'ai' && (
                   <button 
                       onClick={handleGenerateAI}
                       disabled={isGenerating}
                       className="w-full py-4 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-2xl font-black uppercase text-[11px] tracking-widest shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 border border-orange-400/30"
                   >
                       <i className="fa-solid fa-wand-magic-sparkles"></i> 
                       {aiCardImage ? 'Vẽ lại (Re-Design)' : 'BIẾN HÌNH (AI MAGIC)'}
                   </button>
               )}

               <div className="flex gap-3">
                   <button onClick={onClose} className="px-6 py-4 bg-white/10 text-white border border-white/10 rounded-2xl font-bold uppercase text-[10px] hover:bg-white/20 transition-colors">
                       Đóng
                   </button>
                   <button 
                       onClick={handleDownload} 
                       disabled={isLoadingToken || isCapturing || (currentStyle.type === 'ai' && !aiCardImage)}
                       className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-lg hover:bg-indigo-500 transition-all disabled:opacity-50 disabled:grayscale flex items-center justify-center gap-2 border border-indigo-400/30"
                   >
                       {isCapturing ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-download"></i>}
                       LƯU ẢNH VỀ MÁY
                   </button>
               </div>
           </div>
           
       </div>
    </div>
  );
};

export default AuroCardView;
