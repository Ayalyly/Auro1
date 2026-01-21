
import React, { useState, useRef } from 'react';
import { Character, UserProfile, Message, AppSettings, ExportOptions, AuraExportData } from '../types';

interface ImportExportModalProps {
  onClose: () => void;
  // Data for Export
  character: Character | null;
  user: UserProfile;
  messages: Message[];
  settings: AppSettings;
  currentWorldId: string | null;
  currentBranchId: string;
  // Handlers for Import
  onImportData: (data: AuraExportData, options: { 
      importChar: boolean, 
      importUser: boolean, 
      importChat: boolean, 
      importSettings: boolean 
  }) => void;
  t: (key: string) => string;
}

const ImportExportModal: React.FC<ImportExportModalProps> = ({ 
    onClose, character, user, messages, settings, currentWorldId, currentBranchId, onImportData, t
}) => {
  const [mode, setMode] = useState<'menu' | 'export_config' | 'import_preview'>('menu');
  
  // EXPORT STATE
  const [expOpts, setExpOpts] = useState<ExportOptions>({
      includeCharacter: true,
      chatMode: 'all',
      includeWorld: true,
      includeSystem: true,
      includeUser: true,
      hideKeys: true,
      hideWorldId: true
  });

  // IMPORT STATE
  const [importedJson, setImportedJson] = useState<AuraExportData | null>(null);
  const [impSelection, setImpSelection] = useState({
      importChar: true,
      importUser: true,
      importChat: true,
      importSettings: false // Default off for safety
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- LOGIC: EXPORT ---
  const handleExport = () => {
      if (!character) {
          alert("Chưa có nhân vật để xuất!");
          return;
      }

      // 1. Prepare Data based on Options
      const exportPayload: AuraExportData = {
          meta: {
              version: '0.9.8',
              timestamp: Date.now(),
              platform: 'AuroWorld', // Changed from AuraWorld to AuroWorld
              type: 'CUSTOM'
          }
      };

      // Character & World Data
      if (expOpts.includeCharacter) {
          const charCopy = { ...character };
          // If NOT including World (NPCs/Social), strip them? 
          // Actually, character object implies world context. 
          // If includeWorld is false, we might reset socialPosts or world.shopNPCs to defaults.
          if (!expOpts.includeWorld) {
              charCopy.socialPosts = [];
              charCopy.world = { ...charCopy.world, shopNPCs: [] }; // Minimal
          }
          exportPayload.character = charCopy;
      }

      // User Data
      if (expOpts.includeUser) {
          exportPayload.user = user;
      }

      // Messages (Branching Logic)
      if (expOpts.chatMode === 'all') {
          exportPayload.messages = messages;
      } else if (expOpts.chatMode === 'current_branch') {
          // Filter logic needs to match App.tsx's getVisibleMessages, but simplified here:
          // We export ALL messages that have branchId = current or main, simplistic approach for JSON
          // Ideally, we dump all messages if 'all', or none. 'current_branch' is tricky for restore.
          // Let's stick to simple filtering:
          exportPayload.messages = messages.filter(m => !m.branchId || m.branchId === 'main' || m.branchId === currentBranchId);
      }

      // Settings
      if (expOpts.includeSystem) {
          const settCopy = { ...settings };
          if (expOpts.hideKeys) {
              settCopy.apiConfigs = []; // Strip Keys
          }
          exportPayload.settings = settCopy;
      }

      // World ID
      if (!expOpts.hideWorldId) {
          exportPayload.worldId = currentWorldId || undefined;
      }

      // 2. Download
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `AuroBackup_${character.name}_${new Date().toISOString().slice(0,10)}.json`;
      a.click();
      
      onClose();
  };

  // --- LOGIC: IMPORT ---
  const handleFileRead = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
          try {
              const json = JSON.parse(event.target?.result as string);
              // Support both legacy "AuraWorld" and new "AuroWorld"
              if (json.meta && (json.meta.platform === 'AuraWorld' || json.meta.platform === 'AuroWorld')) {
                  setImportedJson(json);
                  setMode('import_preview');
                  // Auto-detect available data
                  setImpSelection({
                      importChar: !!json.character,
                      importUser: !!json.user,
                      importChat: !!json.messages && json.messages.length > 0,
                      importSettings: !!json.settings
                  });
              } else {
                  alert("File JSON không hợp lệ hoặc không phải định dạng Auro World.");
              }
          } catch (err) { alert("Lỗi đọc file JSON."); }
      };
      reader.readAsText(file);
  };

  const executeImport = () => {
      if (importedJson) {
          onImportData(importedJson, impSelection);
          onClose();
      }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-300">
        <div className="bg-white/90 backdrop-blur-xl w-full max-w-lg rounded-[2rem] shadow-2xl border border-white p-6 relative flex flex-col max-h-[90vh] overflow-hidden">
            
            {/* HEADER */}
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-500 text-white flex items-center justify-center text-lg shadow-lg shadow-indigo-200">
                        <i className={`fa-solid ${mode === 'menu' ? 'fa-folder-open' : (mode === 'export_config' ? 'fa-file-export' : 'fa-file-import')}`}></i>
                    </div>
                    <div>
                        <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">
                            {mode === 'menu' ? t('imex.title.menu') : (mode === 'export_config' ? t('imex.title.export') : t('imex.title.import'))}
                        </h2>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t('imex.subtitle')}</p>
                    </div>
                </div>
                <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 hover:text-rose-500 transition-colors"><i className="fa-solid fa-xmark"></i></button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-1">
                
                {/* MODE: MENU */}
                {mode === 'menu' && (
                    <div className="space-y-4">
                        <button onClick={() => setMode('export_config')} className="w-full p-5 rounded-2xl bg-gradient-to-r from-indigo-50 to-white border border-indigo-100 hover:border-indigo-300 transition-all flex items-center gap-4 group text-left shadow-sm">
                            <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-indigo-500 group-hover:scale-110 transition-transform shadow-sm"><i className="fa-solid fa-download text-xl"></i></div>
                            <div className="flex-1">
                                <h3 className="font-black text-slate-700 uppercase text-sm group-hover:text-indigo-600 transition-colors">{t('imex.btn.export')}</h3>
                                <p className="text-[10px] text-slate-500 mt-1">{t('imex.desc.export')}</p>
                            </div>
                            <i className="fa-solid fa-chevron-right text-slate-300"></i>
                        </button>

                        <button onClick={() => fileInputRef.current?.click()} className="w-full p-5 rounded-2xl bg-gradient-to-r from-emerald-50 to-white border border-emerald-100 hover:border-emerald-300 transition-all flex items-center gap-4 group text-left shadow-sm">
                            <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleFileRead} />
                            <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-emerald-500 group-hover:scale-110 transition-transform shadow-sm"><i className="fa-solid fa-upload text-xl"></i></div>
                            <div className="flex-1">
                                <h3 className="font-black text-slate-700 uppercase text-sm group-hover:text-emerald-600 transition-colors">{t('imex.btn.import')}</h3>
                                <p className="text-[10px] text-slate-500 mt-1">{t('imex.desc.import')}</p>
                            </div>
                            <i className="fa-solid fa-chevron-right text-slate-300"></i>
                        </button>

                        <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 mt-4">
                            <div className="flex gap-2 items-start">
                                <i className="fa-solid fa-triangle-exclamation text-amber-500 text-xs mt-0.5"></i>
                                <p className="text-[10px] text-amber-800 leading-relaxed font-medium">
                                    {t('imex.warning')}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* MODE: EXPORT CONFIG */}
                {mode === 'export_config' && (
                    <div className="space-y-6">
                        {/* Sections */}
                        <div className="space-y-3">
                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('imex.sec.content')}</h4>
                            
                            <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-transparent hover:border-indigo-200 cursor-pointer transition-colors">
                                <input type="checkbox" checked={expOpts.includeCharacter} onChange={e => setExpOpts({...expOpts, includeCharacter: e.target.checked})} className="accent-indigo-500 w-4 h-4" />
                                <div className="flex-1">
                                    <span className="text-xs font-bold text-slate-700 uppercase block">{t('imex.opt.char')}</span>
                                    <span className="text-[9px] text-slate-400">Character, Appearance, Inventory.</span>
                                </div>
                            </label>

                            <div className="p-3 bg-slate-50 rounded-xl border border-transparent hover:border-indigo-200">
                                <div className="flex items-center gap-3 mb-2">
                                    <i className="fa-solid fa-comments text-slate-400 text-xs"></i>
                                    <span className="text-xs font-bold text-slate-700 uppercase">{t('imex.opt.chat')}</span>
                                </div>
                                <div className="flex gap-2">
                                    {['none', 'current_branch', 'all'].map(opt => (
                                        <button 
                                            key={opt}
                                            onClick={() => setExpOpts({...expOpts, chatMode: opt as any})}
                                            className={`flex-1 py-2 rounded-lg text-[9px] font-bold uppercase transition-all ${expOpts.chatMode === opt ? 'bg-indigo-500 text-white shadow-md' : 'bg-white text-slate-500 border border-slate-200'}`}
                                        >
                                            {opt === 'none' ? 'None' : (opt === 'all' ? 'All' : 'Current')}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <label className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl cursor-pointer">
                                    <input type="checkbox" checked={expOpts.includeWorld} onChange={e => setExpOpts({...expOpts, includeWorld: e.target.checked})} className="accent-indigo-500" />
                                    <span className="text-[10px] font-bold text-slate-600 uppercase">{t('imex.opt.world')}</span>
                                </label>
                                <label className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl cursor-pointer">
                                    <input type="checkbox" checked={expOpts.includeSystem} onChange={e => setExpOpts({...expOpts, includeSystem: e.target.checked})} className="accent-indigo-500" />
                                    <span className="text-[10px] font-bold text-slate-600 uppercase">{t('imex.opt.system')}</span>
                                </label>
                                <label className="flex items-center gap-2 p-3 bg-slate-50 rounded-xl cursor-pointer col-span-2">
                                    <input type="checkbox" checked={expOpts.includeUser} onChange={e => setExpOpts({...expOpts, includeUser: e.target.checked})} className="accent-indigo-500" />
                                    <span className="text-[10px] font-bold text-slate-600 uppercase">{t('imex.opt.user')}</span>
                                </label>
                            </div>
                        </div>

                        <div className="space-y-3 pt-2 border-t border-slate-100">
                             <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('imex.sec.security')}</h4>
                             <label className="flex items-center justify-between p-3 bg-rose-50 rounded-xl border border-rose-100 cursor-pointer">
                                <span className="text-[10px] font-bold text-rose-700 uppercase">{t('imex.opt.hide_key')}</span>
                                <input type="checkbox" checked={expOpts.hideKeys} onChange={e => setExpOpts({...expOpts, hideKeys: e.target.checked})} className="accent-rose-500 w-4 h-4" />
                             </label>
                             <label className="flex items-center justify-between p-3 bg-indigo-50 rounded-xl border border-indigo-100 cursor-pointer">
                                <span className="text-[10px] font-bold text-indigo-700 uppercase">{t('imex.opt.hide_id')}</span>
                                <input type="checkbox" checked={expOpts.hideWorldId} onChange={e => setExpOpts({...expOpts, hideWorldId: e.target.checked})} className="accent-indigo-500 w-4 h-4" />
                             </label>
                        </div>
                    </div>
                )}

                {/* MODE: IMPORT PREVIEW */}
                {mode === 'import_preview' && importedJson && (
                    <div className="space-y-5 animate-in slide-in-from-right duration-300">
                        {/* Summary Card */}
                        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{t('imex.found')}</h4>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-white p-3 rounded-xl border border-slate-100 text-center">
                                    <div className="text-2xl mb-1">{importedJson.character ? '👤' : '❌'}</div>
                                    <p className="text-[9px] font-bold text-slate-500 uppercase">{importedJson.character?.name || 'No Char'}</p>
                                </div>
                                <div className="bg-white p-3 rounded-xl border border-slate-100 text-center">
                                    <div className="text-2xl mb-1 text-indigo-500 font-black">{importedJson.messages?.length || 0}</div>
                                    <p className="text-[9px] font-bold text-slate-500 uppercase">{t('imex.opt.chat')}</p>
                                </div>
                                <div className="bg-white p-3 rounded-xl border border-slate-100 text-center">
                                    <div className="text-lg mb-1 font-bold text-slate-700">v{importedJson.meta.version}</div>
                                    <p className="text-[9px] font-bold text-slate-500 uppercase">Version</p>
                                </div>
                                <div className="bg-white p-3 rounded-xl border border-slate-100 text-center">
                                    <div className="text-lg mb-1 font-bold text-slate-700">{new Date(importedJson.meta.timestamp).toLocaleDateString()}</div>
                                    <p className="text-[9px] font-bold text-slate-500 uppercase">Date</p>
                                </div>
                            </div>
                        </div>

                        {/* Selection Checkboxes */}
                        <div>
                             <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">{t('imex.btn.import')}</h4>
                             <div className="space-y-2">
                                 {importedJson.character && (
                                     <label className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${impSelection.importChar ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-100'}`}>
                                         <input type="checkbox" checked={impSelection.importChar} onChange={e => setImpSelection({...impSelection, importChar: e.target.checked})} className="accent-indigo-500" />
                                         <span className="text-[10px] font-bold text-slate-700 uppercase flex-1">{t('imex.opt.char')}</span>
                                     </label>
                                 )}
                                 {importedJson.user && (
                                     <label className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${impSelection.importUser ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-100'}`}>
                                         <input type="checkbox" checked={impSelection.importUser} onChange={e => setImpSelection({...impSelection, importUser: e.target.checked})} className="accent-indigo-500" />
                                         <span className="text-[10px] font-bold text-slate-700 uppercase flex-1">{t('imex.opt.user')}</span>
                                     </label>
                                 )}
                                 {importedJson.messages && importedJson.messages.length > 0 && (
                                     <label className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${impSelection.importChat ? 'bg-indigo-50 border-indigo-200' : 'bg-white border-slate-100'}`}>
                                         <input type="checkbox" checked={impSelection.importChat} onChange={e => setImpSelection({...impSelection, importChat: e.target.checked})} className="accent-indigo-500" />
                                         <div className="flex-1">
                                             <span className="text-[10px] font-bold text-slate-700 uppercase block">{t('imex.opt.chat')}</span>
                                             <span className="text-[8px] text-slate-400">Overwrite warning.</span>
                                         </div>
                                     </label>
                                 )}
                                 {importedJson.settings && (
                                     <label className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${impSelection.importSettings ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-100'}`}>
                                         <input type="checkbox" checked={impSelection.importSettings} onChange={e => setImpSelection({...impSelection, importSettings: e.target.checked})} className="accent-amber-500" />
                                         <span className="text-[10px] font-bold text-slate-700 uppercase flex-1">{t('imex.opt.system')}</span>
                                     </label>
                                 )}
                             </div>
                        </div>
                    </div>
                )}
            </div>

            {/* FOOTER ACTIONS */}
            <div className="mt-6 pt-4 border-t border-slate-100 flex gap-3">
                {mode !== 'menu' && (
                    <button onClick={() => setMode('menu')} className="px-4 py-3 bg-slate-100 text-slate-500 rounded-xl font-bold uppercase text-[10px] hover:bg-slate-200 transition-colors">{t('imex.btn.back')}</button>
                )}
                
                {mode === 'export_config' && (
                    <button onClick={handleExport} className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all active:scale-95">
                        <i className="fa-solid fa-download mr-2"></i> {t('imex.btn.download')}
                    </button>
                )}

                {mode === 'import_preview' && (
                    <button onClick={executeImport} className="flex-1 py-3 bg-emerald-500 text-white rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-emerald-600 shadow-lg shadow-emerald-200 transition-all active:scale-95">
                        <i className="fa-solid fa-file-import mr-2"></i> {t('imex.btn.confirm')}
                    </button>
                )}
            </div>

        </div>
    </div>
  );
};

export default ImportExportModal;
