import React, { useState, useEffect, useRef } from 'react';
import { Character, Relation, SocialPost, SocialComment, Transaction } from '../types';
import { GeminiService } from '../services/geminiService';

interface PhoneViewProps {
  character: Character;
  onClose: () => void;
  onUpdateCharacter?: (newChar: Character) => void;
  t: (key: string) => string;
}

const RealisticPhoneView: React.FC<PhoneViewProps> = ({ character, onClose, onUpdateCharacter, t }) => {
  const [tab, setTab] = useState<'home' | 'assets' | 'diary' | 'contacts' | 'internalChat' | 'call' | 'chatDetail'>('home');
  const [selectedRelation, setSelectedRelation] = useState<Relation | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isLoadingChat, setIsLoadingChat] = useState(false);
  const [assetTab, setAssetTab] = useState<'overview' | 'properties'>('overview');
  const [isAutoReplying, setIsAutoReplying] = useState(false);
  
  const geminiRef = useRef(new GeminiService());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const filteredRelations = character.relations?.filter(r => r.name !== character.name) || [];

  // Random Event Logic (Legacy)
  useEffect(() => {
     const triggerRandomMessage = async () => {
         if (filteredRelations.length === 0 || !onUpdateCharacter) return;
         if (sessionStorage.getItem('phone_event_triggered')) return;
         if (Math.random() < 0.3) {
             const randomRel = filteredRelations[Math.floor(Math.random() * filteredRelations.length)];
             sessionStorage.setItem('phone_event_triggered', 'true');
             try {
                const history = await geminiRef.current.generateSocialChat(character.name, character.description, randomRel.name, randomRel.type);
                const oldHistory = randomRel.history || [];
                const newUpdates = history.slice(-2); 
                const mergedHistory = [...oldHistory, ...newUpdates];
                const updatedRelations = character.relations.map(r => r.id === randomRel.id ? { ...r, history: mergedHistory, lastMessage: newUpdates[newUpdates.length-1].text } : r);
                onUpdateCharacter({ ...character, relations: updatedRelations });
             } catch (e) { console.error(e); }
         }
     };
     triggerRandomMessage();
  }, []);

  // Auto Chat Simulation Loop
  useEffect(() => {
    let timeout: any;
    
    const simulateChat = async () => {
        if (!isAutoReplying || !selectedRelation || tab !== 'chatDetail' || !onUpdateCharacter) return;
        
        setIsLoadingChat(true); 
        
        const nextMsg = await geminiRef.current.generateNextSocialTurn(
            character.name,
            character.description,
            selectedRelation.name,
            selectedRelation.type,
            selectedRelation.history || []
        );

        if (nextMsg) {
             const newMsg = { ...nextMsg, time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) };
             const updatedHistory = [...(selectedRelation.history || []), newMsg];
             
             // Update Local State (Ref is cleaner but state works for simple case if careful with deps)
             setSelectedRelation(prev => prev ? ({ ...prev, history: updatedHistory, lastMessage: newMsg.text }) : null);
             
             // Update Global Character State
             const updatedRelations = character.relations.map(r => r.id === selectedRelation.id ? { ...r, history: updatedHistory, lastMessage: newMsg.text } : r);
             onUpdateCharacter({ ...character, relations: updatedRelations });
        }
        
        setIsLoadingChat(false);
        
        // Schedule next if still auto-replying
        if (isAutoReplying) {
             timeout = setTimeout(simulateChat, 4000 + Math.random() * 3000);
        }
    };

    if (isAutoReplying && tab === 'chatDetail') {
        timeout = setTimeout(simulateChat, 2000);
    }

    return () => clearTimeout(timeout);
  }, [isAutoReplying, tab, selectedRelation?.id, selectedRelation?.history?.length]); // Re-run when message added to continue loop

  const handleOpenChat = async (rel: Relation) => {
    setSelectedRelation(rel);
    setTab('chatDetail');
    setIsAutoReplying(false); // Reset auto reply on open
    if ((!rel.history || rel.history.length === 0) && onUpdateCharacter) {
      setIsLoadingChat(true);
      try {
        const history = await geminiRef.current.generateSocialChat(character.name, character.description, rel.name, rel.type);
        const updatedRelations = character.relations.map(r => r.id === rel.id ? { ...r, history: history } : r);
        onUpdateCharacter({ ...character, relations: updatedRelations });
        setSelectedRelation({ ...rel, history: history });
      } catch (error) { console.error(error); } finally { setIsLoadingChat(false); }
    }
  };

  const currency = character.world?.currency || "Xu";
  const totalAssetValue = character.money + (character.properties?.reduce((sum, p) => sum + p.value, 0) || 0);
  
  // Use real transactions, sorted by date desc
  const transactions = [...(character.transactions || [])].sort((a, b) => b.date - a.date);
  const diary = character.diary || [];

  return (
    <div className="h-full w-full p-2 sm:p-4 flex flex-col relative animate-in fade-in zoom-in-95 duration-500 items-center justify-center bg-black/20 backdrop-blur-sm">
      
      {/* MAGITECH DEVICE FRAME */}
      <div className="relative w-full max-w-[360px] h-full max-h-[850px] bg-[#09090b] rounded-[3rem] shadow-[0_0_50px_rgba(0,0,0,0.5)] border-[8px] border-[#1a1a2e] overflow-hidden flex flex-col ring-4 ring-[#2A2A40]/50">
        
        {/* Dynamic Glow Border Effect */}
        <div className="absolute inset-0 rounded-[2.5rem] border border-white/5 pointer-events-none z-50 shadow-[inset_0_0_30px_rgba(0,0,0,0.5)]"></div>
        
        {/* Camera Notch - Sleek Capsule */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-7 bg-[#09090b] rounded-b-[1rem] z-50 flex items-center justify-center gap-3 border-b border-x border-white/10 shadow-lg">
            <div className="w-1.5 h-1.5 rounded-full bg-[#1a1a2e] shadow-[inset_0_0_2px_rgba(255,255,255,0.2)]"></div>
            <div className="w-10 h-1 rounded-full bg-white/10"></div>
            <div className="w-1 h-1 rounded-full bg-blue-900/80"></div>
        </div>

        {/* Wallpaper & Texture */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#1E1E2E] via-[#13132B] to-[#0A0A12] z-0"></div>
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10 z-0 pointer-events-none mix-blend-overlay"></div>
        
        {/* Decorative Grid Lines */}
        <div className="absolute top-1/4 left-0 w-full h-[1px] bg-indigo-500/10 z-0 pointer-events-none"></div>
        <div className="absolute bottom-1/3 left-0 w-full h-[1px] bg-indigo-500/10 z-0 pointer-events-none"></div>

        {/* STATUS BAR */}
        <div className="h-10 w-full flex justify-between items-center px-6 pt-3 text-white/90 z-20 font-bold text-[10px] select-none">
          <span className="tracking-widest">{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          <div className="flex gap-2 items-center">
              <i className="fa-solid fa-signal text-[9px]"></i>
              <i className="fa-solid fa-wifi text-[9px]"></i>
              <div className="w-5 h-2.5 border border-white/40 rounded-[2px] flex items-center p-[1px]">
                  <div className="h-full w-[80%] bg-white"></div>
              </div>
          </div>
        </div>

        {/* --- MAIN SCREEN AREA --- */}
        <div className="flex-1 z-10 flex flex-col overflow-hidden relative">
          
          {tab === 'home' && (
            <div className="flex-1 flex flex-col justify-between p-6 animate-in fade-in duration-300">
              
              {/* TOP WIDGETS */}
              <div className="flex justify-between items-start mt-8">
                  {/* Identity Card */}
                  <div className="flex items-center gap-3 bg-white/5 border border-white/10 backdrop-blur-md p-2 pr-4 rounded-2xl shadow-lg hover:bg-white/10 transition-colors cursor-default">
                      <img src={character.avatar} className="w-10 h-10 rounded-xl object-cover border border-white/20 shadow-sm" />
                      <div>
                          <h2 className="text-[11px] font-black text-white uppercase tracking-wider">{character.name}</h2>
                          <p className="text-[9px] text-indigo-300 font-mono flex items-center gap-1">
                              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></span>
                              ONLINE
                          </p>
                      </div>
                  </div>
              </div>

              {/* CENTER CLOCK */}
              <div className="text-center my-auto">
                  <h1 className="text-6xl font-thin text-white tracking-tighter opacity-90 drop-shadow-[0_0_20px_rgba(255,255,255,0.2)]">
                      {currentTime.getHours()}:{currentTime.getMinutes() < 10 ? '0'+currentTime.getMinutes() : currentTime.getMinutes()}
                  </h1>
                  <p className="text-[10px] text-indigo-200/60 uppercase tracking-[0.4em] mt-2 font-light">
                      {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                  </p>
              </div>

              {/* APP DOCK */}
              <div className="bg-white/5 backdrop-blur-xl rounded-[2rem] p-4 border border-white/10">
                  <div className="grid grid-cols-4 gap-4">
                     {[
                        { id: 'assets', icon: 'fa-wallet', color: 'text-amber-400', label: t('phone.app.assets'), bg: 'from-amber-500/20 to-amber-900/20' },
                        { id: 'diary', icon: 'fa-book-journal-whills', color: 'text-emerald-400', label: t('phone.app.diary'), bg: 'from-emerald-500/20 to-emerald-900/20' },
                        { id: 'contacts', icon: 'fa-address-book', color: 'text-blue-400', label: t('phone.app.contacts'), bg: 'from-blue-500/20 to-blue-900/20' },
                        { id: 'internalChat', icon: 'fa-comments', color: 'text-indigo-400', label: t('phone.app.messages'), bg: 'from-indigo-500/20 to-indigo-900/20' },
                        { id: 'call', icon: 'fa-phone', color: 'text-rose-400', label: t('phone.app.call'), bg: 'from-rose-500/20 to-rose-900/20' },
                     ].map((app) => (
                         <button key={app.id} onClick={() => setTab(app.id as any)} className="flex flex-col items-center gap-2 group">
                            <div className={`w-14 h-14 rounded-[1.2rem] bg-gradient-to-br ${app.bg} border border-white/10 backdrop-blur-md flex items-center justify-center shadow-lg group-active:scale-95 transition-all group-hover:border-white/30 group-hover:shadow-[0_0_15px_rgba(255,255,255,0.1)] relative overflow-hidden`}>
                                <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                <i className={`fa-solid ${app.icon} text-xl ${app.color} drop-shadow-sm`}></i>
                            </div>
                            <span className="text-[9px] font-bold uppercase text-slate-400 tracking-wide group-hover:text-white transition-colors">{app.label}</span>
                         </button>
                     ))}
                     
                     {/* Close Button as an App */}
                     <button onClick={onClose} className="flex flex-col items-center gap-2 group opacity-70 hover:opacity-100">
                        <div className="w-14 h-14 rounded-[1.2rem] bg-slate-800/50 border border-white/10 flex items-center justify-center group-active:scale-95 transition-all shadow-inner">
                            <i className="fa-solid fa-power-off text-lg text-slate-500"></i>
                        </div>
                        <span className="text-[9px] font-bold uppercase text-slate-500 tracking-wide">EXIT</span>
                     </button>
                  </div>
              </div>
            </div>
          )}

          {/* SHARED HEADER FOR SUB-APPS */}
          {tab !== 'home' && tab !== 'call' && (
              <div className="h-14 px-5 flex items-center gap-4 shrink-0 border-b border-white/5 bg-[#0F0F1A]/90 backdrop-blur-xl z-30 shadow-sm">
                  <button onClick={() => setTab('home')} className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 transition-colors border border-white/10 active:scale-90">
                      <i className="fa-solid fa-chevron-left text-xs"></i>
                  </button>
                  <span className="text-xs font-black text-white uppercase tracking-[0.2em] flex-1 text-center truncate">
                      {tab === 'assets' ? t('phone.assets.title') : 
                       tab === 'diary' ? t('phone.diary.title') :
                       tab === 'contacts' ? t('phone.contacts.title') :
                       tab === 'internalChat' ? t('phone.messages.title') :
                       selectedRelation?.name}
                  </span>
                  <div className="w-8"></div> {/* Spacer */}
              </div>
          )}

          {/* ASSETS APP */}
          {tab === 'assets' && (
            <div className="flex-1 flex flex-col bg-[#0F0F1A] text-slate-200 overflow-hidden animate-in slide-in-from-right duration-300">
               <div className="p-5 pb-2">
                   {/* Net Worth Card */}
                   <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-3xl p-6 shadow-xl relative overflow-hidden group">
                       <div className="absolute top-0 right-0 p-4 opacity-30 group-hover:scale-110 transition-transform"><i className="fa-solid fa-chart-pie text-5xl text-white"></i></div>
                       <p className="text-[10px] font-bold text-indigo-200 uppercase tracking-widest mb-1 opacity-80">{t('phone.assets.net_worth')}</p>
                       <h2 className="text-3xl font-black text-white tracking-tight">{totalAssetValue.toLocaleString()} <span className="text-sm opacity-80 font-medium">{currency}</span></h2>
                   </div>

                   {/* Tabs */}
                   <div className="flex gap-2 mt-5 bg-black/20 p-1.5 rounded-2xl border border-white/5">
                       <button onClick={() => setAssetTab('overview')} className={`flex-1 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${assetTab === 'overview' ? 'bg-white text-black shadow-lg scale-[1.02]' : 'text-slate-500 hover:text-slate-300'}`}>{t('phone.assets.overview')}</button>
                       <button onClick={() => setAssetTab('properties')} className={`flex-1 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${assetTab === 'properties' ? 'bg-white text-black shadow-lg scale-[1.02]' : 'text-slate-500 hover:text-slate-300'}`}>{t('phone.assets.properties')}</button>
                   </div>
               </div>

               <div className="flex-1 overflow-y-auto custom-scrollbar p-5 pt-2">
                   {assetTab === 'overview' && (
                       <div className="space-y-3">
                           <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
                               <div className="flex items-center gap-3">
                                   <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/20 text-lg"><i className="fa-solid fa-wallet"></i></div>
                                   <span className="text-xs font-bold uppercase text-slate-300">{t('phone.assets.cash')}</span>
                               </div>
                               <span className="text-sm font-mono font-bold text-white tracking-wide">{character.money.toLocaleString()}</span>
                           </div>
                           
                           <div className="flex items-center gap-2 mt-6 mb-3">
                               <div className="h-[1px] bg-white/10 flex-1"></div>
                               <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{t('phone.assets.history')}</p>
                               <div className="h-[1px] bg-white/10 flex-1"></div>
                           </div>
                           
                           {transactions.length > 0 ? transactions.map(tx => (
                               <div key={tx.id} className="flex justify-between items-center p-3 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                                   <div className="flex items-center gap-3">
                                       <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] ${tx.type === 'IN' ? 'bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/30' : 'bg-rose-500/10 text-rose-400 ring-1 ring-rose-500/30'}`}>
                                           <i className={`fa-solid ${tx.type === 'IN' ? 'fa-arrow-down' : 'fa-arrow-up'}`}></i>
                                       </div>
                                       <div>
                                           <p className="text-[10px] font-bold text-slate-200 line-clamp-1">{tx.description}</p>
                                           <p className="text-[8px] text-slate-500 font-mono mt-0.5">{new Date(tx.date).toLocaleDateString()}</p>
                                       </div>
                                   </div>
                                   <span className={`text-[10px] font-mono font-bold ${tx.type === 'IN' ? 'text-emerald-400' : 'text-slate-400'}`}>
                                       {tx.type === 'IN' ? '+' : '-'}{tx.amount.toLocaleString()}
                                   </span>
                               </div>
                           )) : (
                               <div className="text-center py-10 opacity-30 text-[9px] uppercase tracking-widest font-bold border-2 border-dashed border-white/10 rounded-2xl">NO DATA</div>
                           )}
                       </div>
                   )}

                   {assetTab === 'properties' && (
                       <div className="space-y-4">
                           {character.properties?.map((prop, idx) => (
                               <div key={idx} className="bg-slate-800/50 rounded-3xl overflow-hidden border border-white/10 group shadow-lg">
                                   <div className="h-28 bg-slate-900 relative overflow-hidden">
                                       {prop.image.startsWith('http') ? <img src={prop.image} className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500" /> : <div className="w-full h-full flex items-center justify-center text-4xl opacity-30 animate-pulse">{prop.image}</div>}
                                       <span className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-2 py-1 rounded-lg text-[9px] font-black uppercase text-white border border-white/10 shadow-sm">{prop.type}</span>
                                   </div>
                                   <div className="p-4">
                                       <h4 className="font-black text-white text-xs uppercase mb-1 tracking-wide">{prop.name}</h4>
                                       <div className="flex justify-between items-center mt-3">
                                           <span className="text-[10px] text-slate-400 flex items-center gap-1.5"><i className="fa-solid fa-location-dot text-indigo-500"></i> {prop.location}</span>
                                           <span className="text-amber-400 font-mono font-bold text-xs bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">{prop.value.toLocaleString()}</span>
                                       </div>
                                   </div>
                               </div>
                           ))}
                           {(!character.properties || character.properties.length === 0) && (
                               <div className="text-center py-20 opacity-40">
                                   <i className="fa-solid fa-building text-4xl text-slate-600 mb-3 block"></i>
                                   <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{t('phone.assets.no_prop')}</p>
                               </div>
                           )}
                       </div>
                   )}
               </div>
            </div>
          )}

          {/* CONTACTS APP */}
          {tab === 'contacts' && (
             <div className="flex-1 flex flex-col bg-[#0F0F1A] overflow-hidden animate-in slide-in-from-right duration-300">
                <div className="flex-1 p-5 space-y-3 overflow-y-auto custom-scrollbar">
                   {filteredRelations.map(rel => (
                      <div key={rel.id} className="flex items-center gap-4 p-3 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors group">
                         <div className="relative">
                            <img src={rel.avatar} className="w-12 h-12 rounded-2xl object-cover border border-white/10 bg-slate-800 shadow-sm" />
                            {rel.affinityWithChar > 80 && <div className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 rounded-full border-2 border-[#0F0F1A] flex items-center justify-center"><i className="fa-solid fa-heart text-[6px] text-white"></i></div>}
                         </div>
                         <div className="flex-1 min-w-0">
                            <p className="text-xs font-black text-slate-200 uppercase truncate group-hover:text-white transition-colors">{rel.name}</p>
                            <p className="text-[9px] text-indigo-400 font-bold uppercase tracking-widest mt-0.5">{rel.type}</p>
                         </div>
                         <div className="flex flex-col items-end gap-1">
                             <div className="text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">{rel.affinityWithChar}%</div>
                         </div>
                      </div>
                   ))}
                   {filteredRelations.length === 0 && <div className="text-center py-20 text-slate-500 italic text-[10px]">{t('phone.contacts.empty')}</div>}
                </div>
             </div>
          )}

          {/* MESSAGES LIST APP */}
          {tab === 'internalChat' && (
             <div className="flex-1 flex flex-col bg-[#0F0F1A] overflow-hidden animate-in slide-in-from-right duration-300">
                <div className="flex-1 p-0 overflow-y-auto custom-scrollbar">
                   {filteredRelations.map(rel => (
                      <button key={rel.id} onClick={() => handleOpenChat(rel)} className="w-full flex items-center gap-4 p-5 hover:bg-white/5 transition-all border-b border-white/5 text-left active:bg-white/10 group">
                         <div className="relative">
                             <img src={rel.avatar} className="w-12 h-12 rounded-full object-cover border border-white/10 bg-slate-800 ring-2 ring-transparent group-hover:ring-indigo-500/50 transition-all" />
                             <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-[3px] border-[#0F0F1A] rounded-full"></div>
                         </div>
                         <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-center mb-1">
                               <p className="text-xs font-black text-slate-200 uppercase group-hover:text-white transition-colors">{rel.name}</p>
                               <span className="text-[9px] text-slate-600 font-mono group-hover:text-slate-400">Now</span>
                            </div>
                            <p className="text-[10px] text-slate-400 truncate opacity-70 group-hover:opacity-100 transition-opacity font-medium">{rel.lastMessage || '...'}</p>
                         </div>
                      </button>
                   ))}
                   {filteredRelations.length === 0 && <div className="text-center py-20 text-slate-500 italic text-[10px]">{t('phone.messages.empty')}</div>}
                </div>
             </div>
          )}

          {/* CHAT DETAIL */}
          {tab === 'chatDetail' && selectedRelation && (
             <div className="flex-1 flex flex-col bg-[#0F0F1A] animate-in slide-in-from-right duration-300">
                <div className="flex-1 p-4 space-y-4 overflow-y-auto custom-scrollbar flex flex-col-reverse">
                   {isLoadingChat ? (
                       <div className="flex items-center gap-2 px-4 py-3 bg-white/5 rounded-2xl rounded-bl-none self-start w-fit animate-pulse">
                           <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></div>
                           <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-100"></div>
                           <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-200"></div>
                       </div>
                   ) : (
                       selectedRelation.history && selectedRelation.history.length > 0 ? (
                           [...selectedRelation.history].reverse().map((msg, idx) => (
                              <div key={idx} className={`flex ${msg.sender === 'NPC' ? 'justify-start' : 'justify-end'} animate-in slide-in-from-bottom-2 fade-in duration-200`}>
                                 {msg.sender === 'NPC' && <img src={selectedRelation.avatar} className="w-8 h-8 rounded-full border border-white/10 mr-2 self-end bg-slate-800" />}
                                 <div className={`max-w-[75%] p-3 px-4 rounded-[1.2rem] text-[11px] leading-relaxed shadow-sm ${msg.sender === 'NPC' ? 'bg-[#1E1E2E] text-slate-200 rounded-bl-none border border-white/5' : 'bg-indigo-600 text-white rounded-br-none shadow-indigo-900/20'}`}>
                                    {msg.text}
                                 </div>
                              </div>
                           ))
                       ) : (
                           <div className="text-center py-20 text-slate-600 italic text-[9px]">{t('phone.chat.empty')}</div>
                       )
                   )}
                </div>
                
                {/* Chat Action Bar */}
                <div className="p-3 bg-[#131320] border-t border-white/5 flex gap-2 items-center safe-pb">
                   <button 
                        onClick={() => setIsAutoReplying(!isAutoReplying)} 
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border ${isAutoReplying ? 'bg-indigo-500 text-white border-indigo-400 animate-pulse shadow-[0_0_15px_rgba(99,102,241,0.5)]' : 'bg-white/5 text-slate-500 border-white/5 hover:bg-white/10'}`}
                        title="Auto Reply"
                   >
                        <i className="fa-solid fa-robot text-sm"></i>
                   </button>
                   <div className="flex-1 h-10 bg-white/5 rounded-full border border-white/5 flex items-center px-4 text-[10px] text-slate-500 italic">
                        {t('phone.chat.spy')}
                   </div>
                   <button className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white shadow-lg hover:bg-indigo-500 active:scale-95 transition-all"><i className="fa-solid fa-paper-plane text-xs"></i></button>
                </div>
             </div>
          )}

          {/* CALL APP */}
          {tab === 'call' && (
             <div className="flex-1 flex flex-col items-center justify-center bg-gradient-to-b from-indigo-950 to-black text-white p-8 animate-in fade-in duration-500 relative overflow-hidden">
                {/* Background Animation */}
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] opacity-20 animate-pulse"></div>
                <div className="absolute w-64 h-64 bg-indigo-500/20 rounded-full blur-[80px] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse duration-[3000ms]"></div>

                <div className="flex-1 flex flex-col items-center justify-center gap-8 z-10 w-full mb-10">
                   <div className="relative">
                       <div className="absolute -inset-6 bg-indigo-500/20 rounded-full blur-xl animate-pulse"></div>
                       <div className="absolute -inset-1 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-full animate-spin duration-[5000ms] opacity-50"></div>
                       <img src={selectedRelation?.avatar || character.avatar} className="w-32 h-32 rounded-full border-4 border-[#09090b] shadow-2xl relative z-10 object-cover bg-slate-800" />
                   </div>
                   <div className="text-center">
                      <h3 className="text-2xl font-black uppercase tracking-widest text-white drop-shadow-md">{selectedRelation?.name || 'Unknown'}</h3>
                      <p className="text-indigo-400 font-mono text-[10px] uppercase tracking-[0.4em] mt-3 animate-pulse">{t('phone.call.calling')}</p>
                   </div>
                </div>
                
                <div className="w-full space-y-8 z-10 pb-8">
                    <div className="grid grid-cols-3 gap-6 w-full px-4">
                       <div className="flex flex-col items-center gap-2 opacity-50"><div className="w-14 h-14 bg-white/10 rounded-full flex items-center justify-center backdrop-blur-sm border border-white/5"><i className="fa-solid fa-microphone-slash text-xl"></i></div></div>
                       <div className="flex flex-col items-center gap-2 opacity-50"><div className="w-14 h-14 bg-white/10 rounded-full flex items-center justify-center backdrop-blur-sm border border-white/5"><i className="fa-solid fa-video text-xl"></i></div></div>
                       <div className="flex flex-col items-center gap-2 opacity-50"><div className="w-14 h-14 bg-white/10 rounded-full flex items-center justify-center backdrop-blur-sm border border-white/5"><i className="fa-solid fa-volume-high text-xl"></i></div></div>
                    </div>
                    
                    <div className="flex justify-center">
                        <button onClick={() => setTab('home')} className="w-20 h-20 bg-rose-500 text-white rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(244,63,94,0.5)] active:scale-90 transition-all z-10 hover:bg-rose-600 animate-bounce">
                            <i className="fa-solid fa-phone-slash text-2xl"></i>
                        </button>
                    </div>
                </div>
             </div>
          )}

          {/* DIARY APP */}
          {tab === 'diary' && (
             <div className="flex-1 flex flex-col bg-[#0F0F1A] overflow-hidden animate-in slide-in-from-right duration-300">
                <div className="flex-1 p-6 overflow-y-auto custom-scrollbar space-y-5">
                   {diary.map((entry, idx) => (
                      <div key={idx} className="bg-[#1E1E2E] p-5 rounded-2xl border-l-4 border-indigo-500 relative shadow-md group hover:bg-[#252538] transition-colors">
                         <div className="flex justify-between items-center mb-3">
                             <p className="text-[10px] font-black text-indigo-300 uppercase tracking-widest font-mono">{new Date(entry.date).toLocaleDateString('vi-VN')}</p>
                             <i className="fa-solid fa-feather text-white/10 text-sm group-hover:text-indigo-500/50 transition-colors"></i>
                         </div>
                         <p className="text-xs text-slate-300 italic leading-relaxed font-serif opacity-90">"{entry.content}"</p>
                      </div>
                   ))}
                   {diary.length === 0 && (
                      <div className="flex flex-col items-center justify-center h-full opacity-30 gap-4">
                         <i className="fa-solid fa-book-open text-5xl text-slate-600"></i>
                         <div className="text-center text-[10px] font-black uppercase tracking-widest italic text-slate-500">{t('phone.diary.empty')}</div>
                      </div>
                   )}
                </div>
             </div>
          )}
        </div>
        
        {/* Home Indicator */}
        <div className="h-6 w-full flex justify-center items-center shrink-0 z-20 pb-2">
            <div className="w-32 h-1.5 bg-white/20 rounded-full backdrop-blur-sm shadow-sm"></div>
        </div>
        
      </div>
    </div>
  );
};

export default RealisticPhoneView;